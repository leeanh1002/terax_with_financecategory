const fs = require('fs');

let appJs = fs.readFileSync('public/app.js', 'utf8');

// The replacement logic:
// 1. We replace the loop that generates html for `request-form-sections`.
// 2. We separate it into wizardRequestHtml and wizardDetailHtml.
const loopRegex = /for\s*\(\s*const\s+sec\s+of\s+activeSections\s*\)\s*\{[\s\S]*?html\s*\+=\s*'<\/div><\/section>';\s*\}/;

const newLoop = `
      let wizardRequestHtml = '';
      let wizardDetailHtml = '';

      for (const sec of activeSections) {
        const visibleFields = [];
        for (const field of sec.fields) {
          if (isEdit) {
            const allowedEditFields = ['requester', 'company_id', 'request_type', 'description', 'sr_status'];
            if (field.key && !allowedEditFields.includes(field.key)) {
              continue;
            }
          }
          visibleFields.push(field);
        }

        if (visibleFields.length === 0) continue;

        const secLabel = (typeof t === 'function' ? t('section.' + sec.name.toLowerCase().replace(/[^a-z0-9]/g, '_'), sec.name) : sec.name).toUpperCase();
        let sectionHtml = \`<section class="request-form-section"><h3 class="request-form-section-title">\${secLabel}</h3><div class="form-grid">\`;
        for (const field of visibleFields) {
          sectionHtml += await renderFieldHTML(moduleKey, field, record);
        }
        sectionHtml += '</div></section>';

        if (secLabel === 'REQUEST DETAIL') {
            wizardDetailHtml += sectionHtml;
        } else {
            wizardRequestHtml += sectionHtml;
        }
      }
      // Inject variables into html context for later use
      html += wizardRequestHtml; // Default html gets request fields
      // We attach wizardDetailHtml to a window variable or just use string replace at the end!
      // Better yet, just embed a placeholder in html and replace it later.
      html += '<div id="WIZARD_DETAIL_PLACEHOLDER" style="display:none;">' + wizardDetailHtml + '</div>';
`;

appJs = appJs.replace(loopRegex, newLoop);

// Now update the wizardHtml string to use the placeholder!
const wizardRegex = /<div id="wizard-detail" class="wizard-content" style="display:none;">.*?<\/div><\/div>/s;
const newWizardHtml = `
      <div id="wizard-detail" class="wizard-content" style="display:none;">
          \${html.match(/<div id="WIZARD_DETAIL_PLACEHOLDER" style="display:none;">([\\s\\S]*?)<\\/div>$/)?.[1] || '<div style="padding: 16px; text-align: center; color: #6b7280; font-style: italic;">Request Detail feature will be updated in the next version.</div>'}
      </div>
`;
// We also need to strip the placeholder from html when injecting into wizard-request
// Actually, let's just use string replace on html before injecting.
appJs = appJs.replace(wizardRegex, newWizardHtml);
appJs = appJs.replace(/\$\{html\}/, '${html.replace(/<div id="WIZARD_DETAIL_PLACEHOLDER"[\\s\\S]*?<\\/div>$/, "")}');

fs.writeFileSync('public/app.js', appJs);
console.log('Fixed wizard tabs generation in app.js');
