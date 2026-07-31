const pool = require('../db');

class RequestModel {
  /**
   * My Approval Slice:
   * Hiển thị request nếu user nằm trong 1 trong 3 tier.
   * Nếu user là tier 2 => tier 1 phải approved rồi.
   * Nếu user là tier 3 => tier 2 phải approved rồi.
   */
  static async getMyApprovals(userEmpId) {
    const query = `
      SELECT * FROM request
      WHERE EXISTS (
        SELECT 1
        FROM jsonb_array_elements(approval_flow->'steps') AS step
        WHERE LOWER(step->>'approver') = LOWER($1)
          AND step->>'status' = 'Pending Approval'
      )
    `;
    const result = await pool.query(query, [userEmpId]);
    return result.rows;
  }

  /**
   * My Request Slice:
   * Chỉ hiển thị nếu user là SR creater, requester, 
   * hoặc nằm trong list 'tag' của bảng "comment" thuộc request đó.
   */
  static async getMyRequests(userEmpId) {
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
    const result = await pool.query(query, [userEmpId]);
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
      let t1Config = policy.tier1_approval;
      if (!t1Config || !t1Config.trim()) {
        const pLvl = (policy.approval_level || '').toLowerCase();
        if (!pLvl.includes('tier 0')) {
          t1Config = 'Direct manager';
        }
      }

      // Map tier 2, 3, policy_lead, sr_owner directly (all now store emails)
      if (policy.tier2_approval) data.tier_2_approval = policy.tier2_approval;
      if (policy.tier3_approval) data.tier_3_approval = policy.tier3_approval;
      if (policy.policy_lead) data.policy_lead = policy.policy_lead;
      if (policy.sr_owner) data.sr_owner = policy.sr_owner;

      let resolvedT1 = null;
      if (t1Config) {
        if (t1Config.toLowerCase() === 'direct manager') {
          const empRes = await client.query(
            'SELECT direct_manager FROM employee WHERE LOWER(email) = LOWER($1) OR LOWER(employee_id) = LOWER($1) OR LOWER(username) = LOWER($1) OR LOWER(full_name) = LOWER($1)',
            [data.requester]
          );
          if (empRes.rows.length > 0 && empRes.rows[0].direct_manager) {
            resolvedT1 = empRes.rows[0].direct_manager;
          }
        } else {
          resolvedT1 = t1Config;
        }
      }

      data.tier_1_approval = resolvedT1 || data.tier_1_approval || data.tier1_approval || null;
      if (data.tier2_approval && !data.tier_2_approval) data.tier_2_approval = data.tier2_approval;
      if (data.tier3_approval && !data.tier_3_approval) data.tier_3_approval = data.tier3_approval;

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

      const isSubmitted = ['pending approval', 'submitted', 'pending'].includes(String(data.sr_status || '').toLowerCase());

      if (isSubmitted && max_tiers >= 1) {
        data.tier_1_status = 'Pending Approval';
        data.tier_2_status = 'Not started yet';
        data.tier_3_status = 'Not started yet';
      } else {
        if (!data.tier_1_status) data.tier_1_status = 'Not started yet';
        if (!data.tier_2_status) data.tier_2_status = 'Not started yet';
        if (!data.tier_3_status) data.tier_3_status = 'Not started yet';
      }

      const approverMap = {
        1: data.tier_1_approval || null,
        2: data.tier_2_approval || null,
        3: data.tier_3_approval || null
      };

      const steps = [];
      for (let i = 1; i <= max_tiers; i++) {
        steps.push({
          level: i,
          approver: approverMap[i] || null,
          status: i === 1 && isSubmitted ? 'Pending Approval' : 'Not started yet',
          action_by: null,
          action_date: null
        });
      }

      const tzTimeStr = new Date().toISOString();
      const auditLogs = [{ timestamp: tzTimeStr, user: data.requester || 'system', action: 'created request' }];
      if (isSubmitted) {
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
  static async getRequestOwnerSlice(userEmpId) {
    const query = `
      SELECT * FROM request
      WHERE policy_lead = $1 OR sr_owner = $1
    `;
    const result = await pool.query(query, [userEmpId]);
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
