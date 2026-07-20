const pool = require('../db');

class RequestModel {
  /**
   * My Approval Slice:
   * Hiển thị request nếu user nằm trong 1 trong 3 tier.
   * Nếu user là tier 2 => tier 1 phải approved rồi.
   * Nếu user là tier 3 => tier 2 phải approved rồi.
   */
  static async getMyApprovals(userEmail) {
    const query = `
      SELECT * FROM request
      WHERE
        (tier_1_approval = $1)
        OR (tier_2_approval = $1 AND LOWER(tier_1_status) = 'approved')
        OR (tier_3_approval = $1 AND LOWER(tier_2_status) = 'approved')
    `;
    const result = await pool.query(query, [userEmail]);
    return result.rows;
  }

  /**
   * My Request Slice:
   * Chỉ hiển thị nếu user là SR creater, requester, 
   * hoặc nằm trong list 'tag' của bảng "comment" thuộc request đó.
   */
  static async getMyRequests(userEmail) {
    const query = `
      SELECT r.* FROM request r
      WHERE r.sr_creater = $1
         OR r.requester = $1
         OR EXISTS (
             SELECT 1 FROM "comment" rd
             WHERE rd.request = r.request_id 
               AND (rd.tag LIKE '%' || $1 || '%')
         )
    `;
    const result = await pool.query(query, [userEmail]);
    return result.rows;
  }

  /**
   * resolveApprovals:
   * Xác định tier_1_approval dựa trên Policy và Requester.
   */
  static async resolveApprovals(data, client = pool) {
    if (!data.request_type || !data.requester) return;

    try {
      // 1. Find the matching Policy by policy_id (request_type holds the policy_id)
      const policyRes = await client.query(
        'SELECT tier1_approval, tier2_approval, tier3_approval, policy_lead, sr_owner, approval_level FROM policy_and_program WHERE policy_id = $1 OR policy_name = $1',
        [data.request_type]
      );

      if (policyRes.rows.length === 0) return;
      const policy = policyRes.rows[0];
      const t1Config = policy.tier1_approval;

      // Map tier 2, 3, policy_lead, sr_owner directly (all now store emails)
      if (policy.tier2_approval) data.tier_2_approval = policy.tier2_approval;
      if (policy.tier3_approval) data.tier_3_approval = policy.tier3_approval;
      if (policy.policy_lead) data.policy_lead = policy.policy_lead;
      if (policy.sr_owner) data.sr_owner = policy.sr_owner;

      if (t1Config) {
        if (t1Config.toLowerCase() === 'direct manager') {
          // 2. Direct Manager => find manager of requester (direct_manager now stores email)
          const empRes = await client.query(
            'SELECT direct_manager FROM employee WHERE email = $1',
            [data.requester]
          );
          if (empRes.rows.length > 0 && empRes.rows[0].direct_manager) {
            data.tier_1_approval = empRes.rows[0].direct_manager; // already an email
          }
        } else {
          // 3. Specific email stored directly in policy (since migration, all are emails)
          data.tier_1_approval = t1Config;
        }
      }

      // Determine if Non-Standard option is applicable
      let isNonStandardApplicable = false;
      let processTierLevel = 0;
      const pLevel = policy.approval_level || '';
      if (pLevel) {
        const lvlStr = pLevel.toLowerCase();
        if (lvlStr.includes('tier 3')) {
          processTierLevel = 3;
        } else if (lvlStr.includes('tier 2')) {
          processTierLevel = 2;
        } else if (lvlStr.includes('tier 1')) {
          processTierLevel = 1;
        } else if (lvlStr.includes('tier 0')) {
          processTierLevel = 0;
        }
      }
      
      let totalConfiguredTiers = 0;
      if (policy.tier3_approval && policy.tier3_approval.trim()) {
        totalConfiguredTiers = 3;
      } else if (policy.tier2_approval && policy.tier2_approval.trim()) {
        totalConfiguredTiers = 2;
      } else if (policy.tier1_approval && policy.tier1_approval.trim()) {
        totalConfiguredTiers = 1;
      }

      if (pLevel && !pLevel.toLowerCase().includes('tier 0') && processTierLevel < totalConfiguredTiers) {
        isNonStandardApplicable = true;
      }

      if (isNonStandardApplicable) {
        data.approval_level = data.approval_level || 'Standard';
      } else {
        data.approval_level = 'Standard';
      }

      // --- SETUP JSONB APPROVAL FLOW ---
      let max_tiers = 3; 
      
      const reqApprovalLevel = (data.approval_level || 'Standard').toLowerCase();
      
      if (reqApprovalLevel === 'standard') {
        // "theo đủ các tier trong APPROVAL LEVEL của process"
        // process.approval_level is "Tier 1", "Tier 2", "Tier 3", "Tier 0"
        if (policy.approval_level && policy.approval_level.toLowerCase().includes('tier 1')) {
           max_tiers = 1;
        } else if (policy.approval_level && policy.approval_level.toLowerCase().includes('tier 2')) {
           max_tiers = 2;
        } else if (policy.approval_level && policy.approval_level.toLowerCase().includes('tier 3')) {
           max_tiers = 3;
        } else if (policy.approval_level && policy.approval_level.toLowerCase().includes('tier 0')) {
           max_tiers = 0; // if tier 0 exists
        }
      } else {
        // "nếu non-standard thì phải qua đầy đủ 3tier"
        max_tiers = 3;
      }

      const steps = [];
      for (let i = 1; i <= max_tiers; i++) {
        steps.push({
          level: i,
          status: 'Not started yet',
          action_by: null,
          action_date: null
        });
      }

      // Initialize the first tier as Pending Approval to start the flow
      if (steps.length > 0) {
        steps[0].status = 'Pending Approval';
      }

      const tzTimeStr = new Date().toISOString();
      const auditLogs = [{ timestamp: tzTimeStr, user: data.requester || 'system', action: 'created request' }];
      if (data.sr_status === 'Pending Approval') {
        auditLogs.push({ timestamp: tzTimeStr, user: data.requester || 'system', action: 'submitted request' });
      }

      data.approval_flow = JSON.stringify({
        total_levels: max_tiers,
        current_level: 1,
        steps: steps,
        audit_log: auditLogs
      });

    } catch (err) {
      console.error('Error resolving approvals:', err);
    }
  }

  /**
   * Request Owner Slice:
   * Lọc các request mà user là SR owner hoặc policy lead.
   */
  static async getRequestOwnerSlice(userEmail) {
    const query = `
      SELECT * FROM request
      WHERE policy_lead = $1 OR sr_owner = $1
    `;
    const result = await pool.query(query, [userEmail]);
    return result.rows;
  }

  /**
   * enrichRequest:
   * Calculates approval_status on the fly for a request record.
   */
  static enrichRequest(record) {
    if (!record) return record;
    let approval_status = 'Pending Approval';
    const status = record.sr_status || '';
    if (status === 'Draft' || status === 'Cancelled' || status === 'Closed' || status === 'Approved' || status === 'Rejected') {
      approval_status = status;
    } else if (status === 'Pending Approval' || status === 'Submitted' || status === 'Pending') {
      approval_status = 'Pending Approval';
    } else {
      approval_status = status || 'Pending Approval';
    }
    record.approval_status = approval_status;
    if (record.policy_approval_level && !record.approval_level) {
      record.approval_level = record.policy_approval_level;
    }
    return record;
  }
}

module.exports = RequestModel;
