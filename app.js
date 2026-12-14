let currentStep_ = 1;
  let formStartedAt_ = Date.now();
  let publicConfig_ = {maxCvMb: 1};
  let submitting_ = false;

  document.addEventListener('DOMContentLoaded', function () {
    document.getElementById('reviewerRegistrationForm').addEventListener('submit', submitRegistration_);
    document.getElementById('cvFile').addEventListener('change', updateCvFileSummary_);
    loadPublicConfig_();
    updateStepView_();
  });

  function callServer_(functionName) {
    const args = Array.prototype.slice.call(arguments, 1);
    if (!window.JIP_API) return Promise.reject(new Error('The registration connection could not be loaded. Please refresh the page.'));
    const timeoutMs = functionName === 'submitReviewerRegistration' ? 120000 : 30000;
    return window.JIP_API.call(functionName, args, '', timeoutMs);
  }

  function cleanErrorMessage_(error) {
    return String(error && error.message ? error.message : error || 'The request could not be completed.')
      .replace(/^(?:Error|Exception):\s*/i, '').trim();
  }

  async function loadPublicConfig_() {
    try {
      const result = await callServer_('getReviewerRegistrationPublicConfig');
      publicConfig_ = result || publicConfig_;
      document.getElementById('journalLogo').src = publicConfig_.logoUrl || '';
      document.getElementById('ojsHeaderLink').href = publicConfig_.ojsUrl || '#';
      document.getElementById('ojsRequirementLink').href = publicConfig_.ojsUrl || '#';
      document.getElementById('footerYear').textContent = publicConfig_.currentYear || new Date().getFullYear();
    } catch (error) {
      document.getElementById('footerYear').textContent = new Date().getFullYear();
      showToast_(error.message, 'error');
    }
  }

  function changeStep_(direction) {
    if (direction > 0 && !validateStep_(currentStep_)) return;
    currentStep_ = Math.max(1, Math.min(6, currentStep_ + direction));
    if (currentStep_ === 6) renderReviewSummary_();
    updateStepView_();
    window.scrollTo({top: 0, behavior: 'smooth'});
  }

  function updateStepView_() {
    document.querySelectorAll('[data-step-panel]').forEach(function (panel) {
      panel.classList.toggle('active', Number(panel.dataset.stepPanel) === currentStep_);
    });
    document.querySelectorAll('.progress-step').forEach(function (step) {
      const number = Number(step.dataset.step);
      step.classList.toggle('active', number === currentStep_);
      step.classList.toggle('complete', number < currentStep_);
    });
    document.getElementById('previousButton').classList.toggle('hidden', currentStep_ === 1);
    document.getElementById('continueButton').classList.toggle('hidden', currentStep_ === 6);
    document.getElementById('submitButton').classList.toggle('hidden', currentStep_ !== 6);
  }

  function validateStep_(stepNumber) {
    const panel = document.querySelector('[data-step-panel="' + stepNumber + '"]');
    if (!panel) return true;
    updateSintaRequirement_();
    const fields = Array.from(panel.querySelectorAll('input, select, textarea'));
    for (let index = 0; index < fields.length; index += 1) {
      if (!fields[index].checkValidity()) {
        fields[index].reportValidity();
        fields[index].focus();
        return false;
      }
    }
    if (stepNumber === 3) {
      const profiles = [
        ['orcid', 'ORCID ID URL', ['orcid.org']],
        ['scopusId', 'Scopus ID URL', ['scopus.com']],
        ['wosResearcherId', 'Web of Science ResearcherID URL', ['webofscience.com', 'publons.com', 'researcherid.com']],
        ['googleScholarUrl', 'Google Scholar URL', ['scholar.google.com', 'scholar.google.co.id']],
        ['rgProfileUrl', 'RG Profile URL', ['researchgate.net']]
      ];
      for (let profileIndex = 0; profileIndex < profiles.length; profileIndex += 1) {
        const profile = profiles[profileIndex];
        const url = value_(profile[0]);
        if (url && !validProfileUrl_(url, profile[2])) {
          showToast_(profile[1] + ' must use an official profile URL.', 'error');
          document.getElementById(profile[0]).focus();
          return false;
        }
      }
    }
    if (stepNumber === 4 && !validateCvFile_()) return false;
    return true;
  }

  function normalizeOrcidClient_(value) {
    return String(value || '').trim().replace(/^https?:\/\/(?:www\.)?orcid\.org\//i, '').toUpperCase();
  }

  function validProfileUrl_(value, allowedHosts) {
    try {
      const url = new URL(String(value || '').trim());
      if (url.protocol !== 'https:' && url.protocol !== 'http:') return false;
      const host = url.hostname.toLowerCase();
      return allowedHosts.some(function (allowed) {
        return host === allowed || host.endsWith('.' + allowed);
      });
    } catch (error) {
      return false;
    }
  }

  function updateSintaRequirement_() {
    const required = value_('country').toLowerCase() === 'indonesia';
    document.getElementById('sintaId').required = required;
    document.getElementById('sintaRequiredMark').classList.toggle('hidden', !required);
  }

  function validateCvFile_() {
    const field = document.getElementById('cvFile');
    const file = field.files && field.files[0];
    if (!file) {
      field.reportValidity();
      return false;
    }
    const extension = file.name.split('.').pop().toLowerCase();
    if (['pdf', 'doc', 'docx'].indexOf(extension) === -1) {
      showToast_('Curriculum Vitae must be a PDF, DOC, or DOCX file.', 'error');
      field.value = '';
      updateCvFileSummary_();
      return false;
    }
    const maxBytes = Number(publicConfig_.maxCvMb || 1) * 1024 * 1024;
    if (file.size > maxBytes) {
      showToast_('Curriculum Vitae must not exceed ' + (publicConfig_.maxCvMb || 1) + ' MB.', 'error');
      field.value = '';
      updateCvFileSummary_();
      return false;
    }
    return true;
  }

  function updateCvFileSummary_() {
    const file = document.getElementById('cvFile').files[0];
    const summary = document.getElementById('cvFileSummary');
    if (!file) {
      summary.textContent = 'PDF, DOC, or DOCX — maximum ' + (publicConfig_.maxCvMb || 1) + ' MB.';
      summary.classList.remove('valid');
      return;
    }
    summary.textContent = file.name + ' — ' + formatFileSize_(file.size);
    summary.classList.add('valid');
  }

  function formatFileSize_(bytes) {
    if (bytes < 1024) return bytes + ' bytes';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / 1024 / 1024).toFixed(2) + ' MB';
  }

  function value_(id) {
    const element = document.getElementById(id);
    return element ? String(element.value || '').trim() : '';
  }

  function checked_(id) {
    const element = document.getElementById(id);
    return Boolean(element && element.checked);
  }

  function startAnotherApplication_() {
    const form = document.getElementById('reviewerRegistrationForm');
    form.reset();
    const submitNotice = document.getElementById('submissionConnectionNotice');
    if (submitNotice) submitNotice.classList.add('hidden');
    currentStep_ = 1;
    formStartedAt_ = Date.now();
    submitting_ = false;
    document.getElementById('submitButton').disabled = false;
    document.getElementById('successRegistrationCode').textContent = '-';
    const successDetail = document.querySelector('.success-detail');
    if (successDetail) successDetail.innerHTML = 'A confirmation has been sent to <strong id="successEmail">-</strong>. Please retain your registration code for correspondence.';
    document.getElementById('cvFileSummary').textContent =
      'PDF, DOC, or DOCX — maximum ' + (publicConfig_.maxCvMb || 1) + ' MB.';
    document.getElementById('cvFileSummary').classList.remove('valid');
    document.getElementById('successView').classList.add('hidden');
    document.getElementById('formView').classList.remove('hidden');
    updateSintaRequirement_();
    updateStepView_();
    window.scrollTo({top: 0, behavior: 'smooth'});
  }

  function escapeHtml_(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#039;');
  }

  function renderReviewSummary_() {
    const file = document.getElementById('cvFile').files[0];
    const items = [
      ['Full Name', value_('fullName')], ['Email', value_('email')],
      ['Phone Number/WhatsApp', value_('phoneNumber')], ['Affiliation', value_('affiliation')],
      ['Country', value_('country')], ['ORCID ID URL', value_('orcid')],
      ['Scopus ID URL', value_('scopusId')], ['Web of Science ResearcherID URL', value_('wosResearcherId') || 'Not provided'],
      ['Google Scholar URL', value_('googleScholarUrl')], ['SINTA ID', value_('sintaId') || 'Not applicable'],
      ['RG Profile URL', value_('rgProfileUrl') || 'Not provided'],
      ['Areas of Expertise', value_('expertise')], ['OJS Username', value_('ojsUsername')],
      ['Curriculum Vitae', file ? file.name : 'Not selected'],
      ['Bank Name', value_('bankName')], ['Account Number', value_('accountNumber')],
      ['Account Holder Name', value_('accountHolderName')],
      ['NPWP / Tax Identification Number (TIN)', value_('taxId')]
    ];
    document.getElementById('reviewSummary').innerHTML = items.map(function (item, index) {
      const full = [2, 3, 8, 10].indexOf(index) !== -1 ? ' full' : '';
      return '<article class="review-item' + full + '"><span>' + escapeHtml_(item[0]) +
        '</span><strong>' + escapeHtml_(item[1]) + '</strong></article>';
    }).join('');
  }

  function fileToPayload_(file) {
    return new Promise(function (resolve, reject) {
      const reader = new FileReader();
      reader.onload = function () {
        const extension = file.name.split('.').pop().toLowerCase();
        const fallbackTypes = {
          pdf: 'application/pdf', doc: 'application/msword',
          docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
        };
        resolve({
          name: file.name,
          size: file.size,
          mimeType: file.type || fallbackTypes[extension] || '',
          base64: String(reader.result || '').split(',')[1] || ''
        });
      };
      reader.onerror = function () { reject(new Error('Curriculum Vitae could not be read.')); };
      reader.readAsDataURL(file);
    });
  }

  async function submitRegistration_(event) {
    event.preventDefault();
    if (submitting_) return;
    for (let step = 1; step <= 5; step += 1) {
      const panel = document.querySelector('[data-step-panel="' + step + '"]');
      const firstInvalid = panel && Array.from(panel.querySelectorAll('input, select, textarea')).find(function (field) { return !field.checkValidity(); });
      if (firstInvalid) { currentStep_ = step; updateStepView_(); }
      if (!validateStep_(step)) {
        currentStep_ = step;
        updateStepView_();
        return;
      }
    }
    if (!validateCvFile_()) return;
    const submitNotice = document.getElementById('submissionConnectionNotice');
    if (submitNotice) submitNotice.classList.add('hidden');
    submitting_ = true;
    document.getElementById('submitButton').disabled = true;
    document.getElementById('loadingOverlay').classList.remove('hidden');
    try {
      const cv = await fileToPayload_(document.getElementById('cvFile').files[0]);
      const payload = {
        fullName: value_('fullName'), email: value_('email'),
        phoneNumber: value_('phoneNumber'), affiliation: value_('affiliation'),
        bankName: value_('bankName'), accountNumber: value_('accountNumber'),
        accountHolderName: value_('accountHolderName'), taxId: value_('taxId'),
        country: value_('country'), orcid: value_('orcid'),
        scopusId: value_('scopusId'), webOfScienceResearcherId: value_('wosResearcherId'),
        googleScholarProfileUrl: value_('googleScholarUrl'), sintaId: value_('sintaId'),
        rgProfileUrl: value_('rgProfileUrl'),
        expertise: value_('expertise'), ojsUsername: value_('ojsUsername'),
        ojsRegistered: checked_('ojsRegistered'), sameOjsEmail: checked_('sameOjsEmail'),
        reviewerConsent: checked_('reviewerConsent'),
        dataProcessingConsent: checked_('dataProcessingConsent'),
        truthDeclaration: checked_('truthDeclaration'), website: value_('website'),
        submittedAfterMs: Date.now() - formStartedAt_, cv: cv
      };
      const result = await callServer_('submitReviewerRegistration', payload);
      document.getElementById('successRegistrationCode').textContent = result.registrationCode || '-';
      const detail = document.querySelector('.success-detail');
      if (detail) {
        detail.innerHTML = result.notificationStatus === 'FAILED'
          ? 'Your application has been saved. The email notification could not be completed. Please retain your registration code for correspondence.'
          : 'A confirmation has been sent to <strong id="successEmail">' + escapeHtml_(result.email || payload.email) + '</strong>. Please retain your registration code for correspondence.';
      }
      document.getElementById('formView').classList.add('hidden');
      document.getElementById('successView').classList.remove('hidden');
      window.scrollTo({top: 0, behavior: 'smooth'});
    } catch (error) {
      showToast_(error.message, 'error');
      const submitNotice = document.getElementById('submissionConnectionNotice');
      if (submitNotice) { submitNotice.textContent = error.message; submitNotice.classList.remove('hidden'); }
      document.getElementById('submitButton').disabled = false;
    } finally {
      submitting_ = false;
      document.getElementById('loadingOverlay').classList.add('hidden');
    }
  }

  let toastTimer_ = null;
  function showToast_(message, type) {
    const toast = document.getElementById('toast');
    toast.textContent = message;
    toast.className = 'toast' + (type === 'error' ? ' error' : '');
    clearTimeout(toastTimer_);
    toastTimer_ = setTimeout(function () { toast.classList.add('hidden'); }, 6000);
  }
