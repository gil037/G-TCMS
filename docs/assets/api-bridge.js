(function () {
  'use strict';

  function apiEndpoint_() {
    var value = String(window.GTCMS_API_ENDPOINT || '').trim();
    if (!value || value.indexOf('DEPLOYMENT_ID') >= 0) {
      throw new Error('API belum dikonfigurasi. Isi GTCMS_API_ENDPOINT di config.js dengan URL Web App Apps Script yang berakhiran /exec.');
    }
    if (!/^https:\/\/script\.google\.com\/macros\/s\/[^/]+\/exec$/i.test(value)) {
      throw new Error('GTCMS_API_ENDPOINT harus berisi URL Web App Google Apps Script yang berakhiran /exec.');
    }
    return value;
  }

  function call_(kind, name, args, token) {
    var endpoint;
    try { endpoint = apiEndpoint_(); }
    catch (error) { return Promise.reject(error); }

    return new Promise(function (resolve, reject) {
      var id = 'gtcms-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2);
      var frameName = 'gtcms_api_' + id.replace(/[^a-z0-9_]/gi, '_');
      var frame = document.createElement('iframe');
      frame.name = frameName;
      frame.title = 'G-TCMS API';
      frame.style.display = 'none';
      frame.setAttribute('aria-hidden', 'true');
      frame.setAttribute('tabindex', '-1');

      var form = document.createElement('form');
      form.method = 'POST';
      form.action = endpoint + '?gtcmsBridge=1';
      form.target = frameName;
      form.style.display = 'none';

      var input = document.createElement('input');
      input.type = 'hidden';
      input.name = 'gtcmsBridgeRequest';
      input.value = JSON.stringify({
        id: id,
        kind: kind,
        name: String(name || ''),
        args: Array.isArray(args) ? args : [],
        token: String(token || ''),
        origin: window.location.origin
      });
      form.appendChild(input);

      var timeoutId;
      function cleanup_() {
        window.removeEventListener('message', onMessage_);
        window.clearTimeout(timeoutId);
        form.remove();
        frame.remove();
      }
      function onMessage_(event) {
        if (event.source !== frame.contentWindow || !event.data || event.data.type !== 'GTCMS_API_RESPONSE' || event.data.id !== id) return;
        cleanup_();
        if (event.data.success) resolve(event.data.result);
        else reject(new Error(event.data.error || 'Permintaan API G-TCMS gagal.'));
      }

      window.addEventListener('message', onMessage_);
      timeoutId = window.setTimeout(function () {
        cleanup_();
        reject(new Error('Waktu tunggu API G-TCMS habis. Periksa deployment Apps Script dan akses Web App.'));
      }, 300000);

      document.body.appendChild(frame);
      document.body.appendChild(form);
      try { form.submit(); }
      catch (error) { cleanup_(); reject(error); }
    });
  }

  window.GTCMSBridge = Object.freeze({
    callAuthenticated: function (name, args, token) { return call_('dispatch', name, args, token); },
    callPublic: function (name, args) { return call_('public', name, args, ''); }
  });
})();
