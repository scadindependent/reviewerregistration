/** Same POST/JSON transport pattern as the installed Payment Confirmation.
 * No custom headers: keep text/plain requests without a CORS preflight.
 * Do not add automatic retries to registration submissions.
 */
(function (global) {
  'use strict';
  function configuredApiUrl_() {
    const raw = String(global.JIP_CONFIG && global.JIP_CONFIG.API_URL || '').trim();
    let url;
    try { url = new URL(raw); } catch (error) { throw new Error('API_URL belum diisi dengan URL Apps Script Reviewer Registration yang berakhiran /exec.'); }
    if (url.protocol !== 'https:' || url.hostname !== 'script.google.com' ||
        !/^\/(?:macros\/|a\/macros\/[^/]+\/)s\/[^/]+\/exec$/.test(url.pathname) ||
        /PASTE_DEPLOYMENT_ID_HERE/.test(raw) || url.username || url.password || url.hash) {
      throw new Error('API_URL belum diisi dengan URL Apps Script Reviewer Registration yang berakhiran /exec.');
    }
    return url.href;
  }
  async function call(fn, args, token, timeoutMs) {
    const url = configuredApiUrl_();
    const submitting = fn === 'submitReviewerRegistration';
    const controller = new AbortController();
    const timer = global.setTimeout(function () { controller.abort(); }, timeoutMs || 60000);
    let awaitingResponse = false;
    try {
      awaitingResponse = true;
      const response = await fetch(url, {
        method: 'POST',
        body: JSON.stringify({fn: fn, args: Array.isArray(args) ? args : [], t: ''}),
        credentials: 'omit', redirect: 'follow', signal: controller.signal
      });
      if (!response.ok) throw new Error('The registration service could not be reached (HTTP ' + response.status + ').');
      const result = await response.json();
      awaitingResponse = false;
      if (!result || result.ok !== true) {
        const error = new Error(result && result.error || 'The registration service could not process the request.');
        if (result && result.code) error.code = result.code;
        throw error;
      }
      return result.data;
    } catch (error) {
      if (awaitingResponse && submitting) {
        const uncertain = new Error('The registration response could not be confirmed. Your application may already have been saved. Please check your email or contact the editorial team before submitting again.');
        uncertain.code = 'UNCERTAIN_RESULT';
        throw uncertain;
      }
      if (error && error.name === 'AbortError') throw new Error('The registration service is taking too long to respond. Please refresh the page.');
      if (error instanceof TypeError) throw new Error('The registration service could not be reached. Please check your connection and try again.');
      throw error;
    } finally { global.clearTimeout(timer); }
  }
  global.JIP_API = Object.freeze({call: call});
})(window);
