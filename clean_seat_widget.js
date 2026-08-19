const fs = require('fs');
const vm = require('vm');

let appJs = fs.readFileSync('public/app.js', 'utf8');

const targetStr = `  let seatWidgetHTML = '';
  if (moduleKey === 'employee') {
    try {
      const summary = await apiGet('/employees/seat-summary');
      if (summary) {
        const limitStr = summary.seat_limit === -1 ? (typeof t === 'function' ? t('seat.unlimited', 'Unlimited') : 'Unlimited') : summary.seat_limit;
        const isOver = summary.seat_limit !== -1 && summary.seat_count >= summary.seat_limit;
        const statusColor = isOver ? '#EF4444' : '#10B981';
        const bgColor = isOver ? '#FEF2F2' : '#ECFDF5';
        const borderColor = isOver ? '#FCA5A5' : '#A7F3D0';
        const progressPercent = summary.seat_limit > 0 ? Math.min(100, Math.round((summary.seat_count / summary.seat_limit) * 100)) : 0;

        seatWidgetHTML = \`
          <div class="seat-summary-banner" style="margin: 16px 24px 0 24px; padding: 16px; background: \${bgColor}; border: 1px solid \${borderColor}; border-radius: 12px; display: flex; align-items: center; justify-content: space-between; font-family: 'Inter', sans-serif; flex-shrink: 0;">
            <div style="display: flex; align-items: center; gap: 12px;">
              <div style="width: 48px; height: 48px; border-radius: 10px; background: \${isOver ? '#FEE2E2' : '#D1FAE5'}; display: flex; align-items: center; justify-content: center;">
                <span class="material-symbols-rounded" style="color: \${statusColor}; font-size: 24px;">group</span>
              </div>
              <div>
                <h4 style="margin: 0 0 4px 0; font-size: 14px; font-weight: 600; color: #1F2937;">\${t('seat.banner_title', 'App Access Seat Status')}</h4>
                <p style="margin: 0; font-size: 12px; color: #4B5563;">
                  \${t('seat.current_plan', 'Plan')}: <strong>\${summary.plan_name || 'Starter'}</strong> | 
                  \${t('seat.usage', 'Usage')}: <strong style="color: \${statusColor};">\${summary.seat_count}</strong> / <strong>\${limitStr}</strong>
                </p>
              </div>
            </div>
            \${summary.seat_limit > 0 ? \`
            <div style="display: flex; flex-direction: column; align-items: flex-end; gap: 6px; width: 180px;">
              <div style="width: 100%; background: #E5E7EB; height: 8px; border-radius: 4px; overflow: hidden;">
                <div style="width: \${progressPercent}%; background: \${statusColor}; height: 100%; border-radius: 4px; transition: width 0.3s ease;"></div>
              </div>
              <span style="font-size: 11px; color: #6B7280; font-weight: 500;">\${progressPercent}% \${t('seat.used_label', 'Used')}</span>
            </div>
            \` : ''}
          </div>
        \`;
      }
    } catch (err) {
      console.warn('Failed to load seat summary widget:', err);
    }
  }`;

appJs = appJs.replace(targetStr, `  let seatWidgetHTML = '';`);

// Validate
try {
  new vm.Script(appJs, { filename: 'public/app.js' });
  fs.writeFileSync('public/app.js', appJs);
  console.log('REMOVED SEAT WIDGET & SYNTAX 100% VALID!');
} catch(e) {
  console.error('Validation failed:', e);
  process.exit(1);
}
