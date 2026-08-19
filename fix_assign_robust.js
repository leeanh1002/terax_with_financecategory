const fs = require('fs');
const vm = require('vm');

let appJs = fs.readFileSync('public/app.js', 'utf8');
let indexHtml = fs.readFileSync('public/index.html', 'utf8');

// =========================================================================
// 1. UPDATE switchWizardTab TO AUTO-INITIALIZE ASSIGN TASK ON TAB CLICK
// =========================================================================
const updatedSwitchWizardTab = `window.switchWizardTab = function(tabName) {
  document.querySelectorAll('.wizard-tab').forEach(el => {
    el.classList.remove('active');
    el.style.borderBottomColor = 'transparent';
    el.style.color = '#6B7280';
  });
  document.querySelectorAll('.wizard-content').forEach(el => {
    el.classList.remove('active');
    el.style.display = 'none';
  });
  
  const activeBtn = document.querySelector(\`.wizard-tab[onclick*="\${tabName}"]\`);
  if (activeBtn) {
    activeBtn.classList.add('active');
    activeBtn.style.borderBottomColor = '#FF6A00';
    activeBtn.style.color = '#111827';
  }
  
  const activeContent = document.getElementById('wizard-' + tabName);
  if (activeContent) {
    activeContent.classList.add('active');
    activeContent.style.display = 'block';
  }

  if (tabName === 'assign' && typeof window.initEmbeddedAssignTask === 'function') {
    const container = document.getElementById('embedded-assign-task-wizard-container');
    if (container && (!container.innerHTML || container.innerHTML.trim() === '')) {
      window.initEmbeddedAssignTask('embedded-assign-task-wizard-container');
    }
  }
};`;

appJs = appJs.replace(
  /window\.switchWizardTab\s*=\s*function\(tabName\) \{[\s\S]*?activeContent\.style\.display = 'block';\s*\}\s*\};/m,
  updatedSwitchWizardTab
);

// =========================================================================
// 2. ROBUST ARRAY/STRING CHECK IN handleRequestTypeChange & initProcessDescriptionAndVisibility
// =========================================================================
const robustElementsCheck = `      // Update visible details
      updateProcessDescriptionDetails(policy);
      updateApprovalLevelVisibility(policy);

      const rawElements = policy ? (policy.elements || policy.element || '') : '';
      const elementsStr = Array.isArray(rawElements) ? rawElements.join(' ').toLowerCase() : String(rawElements).toLowerCase();
      const hasAssignTask = elementsStr.includes('assign_task') || elementsStr.includes('assign task');
      const assignTabBtn = document.getElementById('wizard-tab-assign');
      if (assignTabBtn) {
        assignTabBtn.style.display = hasAssignTask ? 'inline-block' : 'none';
        if (hasAssignTask && typeof window.initEmbeddedAssignTask === 'function') {
          window.initEmbeddedAssignTask('embedded-assign-task-wizard-container');
        }
      }`;

appJs = appJs.replace(
  /\/\/ Update visible details\s*updateProcessDescriptionDetails\(policy\);\s*updateApprovalLevelVisibility\(policy\);[\s\S]*?if \(assignTabBtn\) \{[\s\S]*?\}\s*\}/m,
  robustElementsCheck
);

// Update initProcessDescriptionAndVisibility
const updatedInitProcessDescription = `async function initProcessDescriptionAndVisibility() {
  const typeEl = document.getElementById('f-ticket_type') || document.getElementById('f-request_type');
  const policyId = typeEl ? typeEl.value : null;
  if (!policyId) {
    updateProcessDescriptionDetails(null);
    updateApprovalLevelVisibility(null);
    const assignTabBtn = document.getElementById('wizard-tab-assign');
    if (assignTabBtn) assignTabBtn.style.display = 'none';
    return;
  }
  try {
    const policies = await getSelectOptions('policy');
    const policy = policies.find(p => String(p.policy_id) === String(policyId));
    if (policy) {
      updateProcessDescriptionDetails(policy);
      updateApprovalLevelVisibility(policy);
      const rawElements = policy ? (policy.elements || policy.element || '') : '';
      const elementsStr = Array.isArray(rawElements) ? rawElements.join(' ').toLowerCase() : String(rawElements).toLowerCase();
      const hasAssignTask = elementsStr.includes('assign_task') || elementsStr.includes('assign task');
      const assignTabBtn = document.getElementById('wizard-tab-assign');
      if (assignTabBtn) {
        assignTabBtn.style.display = hasAssignTask ? 'inline-block' : 'none';
        if (hasAssignTask && typeof window.initEmbeddedAssignTask === 'function') {
          window.initEmbeddedAssignTask('embedded-assign-task-wizard-container');
        }
      }
    } else {
      updateProcessDescriptionDetails(null);
      updateApprovalLevelVisibility(null);
      const assignTabBtn = document.getElementById('wizard-tab-assign');
      if (assignTabBtn) assignTabBtn.style.display = 'none';
    }
  } catch (err) {
    console.warn('Error during initProcessDescriptionAndVisibility:', err);
  }
}`;

appJs = appJs.replace(
  /async function initProcessDescriptionAndVisibility\(\) \{[\s\S]*?console\.warn\('Error during initProcessDescriptionAndVisibility:', err\);\s*\}\s*\}/m,
  updatedInitProcessDescription
);

// =========================================================================
// 3. BUMP TO v=1008 IN INDEX.HTML
// =========================================================================
indexHtml = indexHtml.replace(/style\.css\?v=\d+/g, 'style.css?v=1008');
indexHtml = indexHtml.replace(/app\.js\?v=\d+/g, 'app.js?v=1008');
indexHtml = indexHtml.replace(/config\.js\?v=\d+/g, 'config.js?v=1008');
indexHtml = indexHtml.replace(/i18n\.js\?v=\d+/g, 'i18n.js?v=1008');
indexHtml = indexHtml.replace(/notifications\.js\?v=\d+/g, 'notifications.js?v=1008');
indexHtml = indexHtml.replace(/dashboard\.js\?v=\d+/g, 'dashboard.js?v=1008');
fs.writeFileSync('public/index.html', indexHtml);
console.log('1. Bumped index.html to v=1008');

try {
  new vm.Script(appJs, { filename: 'public/app.js' });
  fs.writeFileSync('public/app.js', appJs);
  console.log('2. Successfully validated and updated app.js!');
} catch (e) {
  console.error('Validation error:', e);
  process.exit(1);
}
