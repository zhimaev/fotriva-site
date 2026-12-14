























 

(function (root, factory) {
  'use strict';
  var api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.FotrivaLicense = api;
})(typeof window !== 'undefined' ? window : null, function () {
  'use strict';

  var PREFIX = 'FOTRIVA1';
  var PRODUCT = 'pro_unlock';

   
  var ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
  var CODE_LENGTH = 16;
  var KEY_ID_LENGTH = 64;

  var MAX_PAYLOAD_BYTES = 256;
  var MAX_SIGNATURE_BYTES = 512;
  var MAX_DEVICE_CODES = 5;
  var PAYLOAD_FIELDS = 4;
  var PAYLOAD_FIELDS_WITH_DEVICES = 5;
  var ISSUED_GRACE_DAYS = 1;
  var TAG_PATTERN = /^[A-Za-z0-9._-]{1,24}$/;

  

 
  var TRUSTED = [
    {
      id: '2026-12-09',
      publicKeyBase64:
        'MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAoETZqPWpEubs1cVOHgF4SmTVKdmxNMVPoZY3sJxqWR4sFhfTcLY+Ze7G8MnkQhV836VNvEKSQSyc4VGGNmLk3+sKiP7i20r/6I82c7OvqLBr/9R1bcZU1Z5upUQIWgTrY7KzRPBNOALHwn+lqZgXqbZaV0R9suAFt5Gs9xPSK4QYtD7gWOsgv4WB9vwcyI6L6ywtl5tDqDwDOtSP5pJRSSikdoqivggzY7eoBDHdwoxK+SLoBkENVf3HTvoWoLkcYKGnwXp9K53DTMGy+uSbT+WSpyfusAHth60oftfbT8e/uB+PPQ8rfGuUK03Rh4QAQJWadc7Ml5McjVpYB79KOwIDAQAB'
    }
  ];

   
  var MESSAGES = {
    MALFORMED: 'Это не похоже на ключ FOTRIVA. Проверьте: ключ начинается с FOTRIVA1. и копируется целиком',
    BAD_SIGNATURE: 'Ключ не проходит проверку подписи. Перепроверьте копирование: пробелы в конце допустимы, а вот замена символов — нет',
    WRONG_PRODUCT: 'Ключ не для этой версии приложения. Свяжитесь с продавцом — он выдаст правильный',
    EXPIRED: 'Срок действия ключа истёк. Свяжитесь с продавцом для замены',
    DEVICE_NOT_ALLOWED: 'Этот ключ выдан для другого устройства. Отправьте продавцу код устройства с этого телефона и попросите ключ на него.',
    REVOKED: 'Ключ отозван продавцом. Напишите ему — он выдаст новый.',
    UNSUPPORTED: 'Браузер не может проверить подпись ключа. Откройте сайт по https'
  };

   

  function base64ToBytes(b64) {
    var text = String(b64 || '');
    if (typeof Buffer !== 'undefined' && Buffer.from) {
      return new Uint8Array(Buffer.from(text, 'base64'));
    }
    var bin = atob(text);
    var out = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }

  function base64urlToBytes(text) {
    var s = String(text || '').replace(/-/g, '+').replace(/_/g, '/');
    while (s.length % 4) s += '=';
    try {
      return base64ToBytes(s);
    } catch (e) {
      return new Uint8Array(0);
    }
  }

  function bytesToAscii(bytes) {
    var out = '';
    for (var i = 0; i < bytes.length; i++) out += String.fromCharCode(bytes[i]);
    return out;
  }

  function bytesToHex(bytes) {
    var out = '';
    for (var i = 0; i < bytes.length; i++) {
      var hex = bytes[i].toString(16);
      out += hex.length < 2 ? '0' + hex : hex;
    }
    return out;
  }

   
  function subtle() {
    if (typeof crypto !== 'undefined' && crypto.subtle) return crypto.subtle;
    if (typeof require === 'function') {
      try { return require('crypto').webcrypto.subtle; } catch (e) {   }
    }
    return null;
  }

  function todayEpochDay() {
    var now = new Date();
    return Math.floor(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86400000);
  }

  function fail(failure, message) {
    return { ok: false, failure: failure, error: message || MESSAGES[failure] || 'Ключ не принят' };
  }

   

  



 
  function normalizeDeviceCode(code) {
    var text = String(code == null ? '' : code).toUpperCase();
    var out = '';
    for (var i = 0; i < text.length; i++) {
      var ch = text.charAt(i);
      if ((ch >= '0' && ch <= '9') || (ch >= 'A' && ch <= 'Z')) out += ch;
    }
    return out;
  }

  function formatDeviceCode(code) {
    var normalized = normalizeDeviceCode(code);
    if (normalized.length <= 5) return normalized;
    var parts = [];
    for (var i = 0; i < normalized.length; i += 5) parts.push(normalized.slice(i, i + 5));
    return parts.join('-');
  }

  function newDeviceCode(randomBytes) {
    var bytes = randomBytes;
    if (!bytes) {
      if (typeof crypto === 'undefined' || !crypto.getRandomValues) return '';
      bytes = new Uint8Array(CODE_LENGTH);
      crypto.getRandomValues(bytes);
    }
    var out = '';
    for (var i = 0; i < CODE_LENGTH; i++) out += ALPHABET.charAt(bytes[i] % ALPHABET.length);
    return out;
  }

  function isValidDeviceCode(code) {
    var normalized = normalizeDeviceCode(code);
    if (normalized.length !== CODE_LENGTH) return false;
    for (var i = 0; i < normalized.length; i++) {
      if (ALPHABET.indexOf(normalized.charAt(i)) < 0) return false;
    }
    return true;
  }

   

  
 
  function parseKey(rawKey) {
    var text = String(rawKey == null ? '' : rawKey).trim();
    var normalized = text.replace(/\s+/g, '');
    var parts = normalized.split('.');
    if (parts.length !== 3) return fail('MALFORMED');
    if (parts[0] !== PREFIX) return fail('MALFORMED');
    var payload = base64urlToBytes(parts[1]);
    var signature = base64urlToBytes(parts[2]);
    if (!payload.length || payload.length > MAX_PAYLOAD_BYTES) return fail('MALFORMED');
    if (!signature.length || signature.length > MAX_SIGNATURE_BYTES) return fail('MALFORMED');
    return {
      ok: true,
      prefix: parts[0],
      payload: payload,
      signature: signature,
      raw: text,
      normalized: normalized
    };
  }

   
  function decodePayload(payloadBytes) {
    var text = bytesToAscii(payloadBytes);
    var fields = text.split('|');
    var payload = {
      fields: fields,
      product: fields[0],
      issued: parseLong(fields[1]),
      expires: parseLong(fields[2]),
      tag: fields[3] === undefined ? '' : fields[3],
      devices: []
    };
    if (fields.length >= PAYLOAD_FIELDS_WITH_DEVICES) {
      payload.devices = String(fields[4] || '').split(',')
        .map(function (code) { return code.trim(); })
        .filter(function (code) { return !!code; });
    }
    return payload;
  }

   
  function parseLong(text) {
    if (text === undefined || text === null) return null;
    var value = String(text).trim();
    if (!/^-?\d+$/.test(value)) return null;
    var number = parseInt(value, 10);
    if (isNaN(number)) return null;
    return number;
  }

  function isExpired(expires, todayEpochDay) {
    return !!expires && expires !== 0 && todayEpochDay > expires;
  }

  
 
  function matchesDevice(devices, deviceCode) {
    if (!devices || !devices.length) return true;
    var mine = normalizeDeviceCode(deviceCode);
    if (!mine) return false;
    for (var i = 0; i < devices.length; i++) {
      if (devices[i] === mine) return true;
    }
    return false;
  }

   

  
 
  function parseRevocationList(text) {
    var out = [];
    var lines = String(text || '').split('\n');
    for (var i = 0; i < lines.length; i++) {
      var line = lines[i].trim();
      if (!line || line.charAt(0) === '#') continue;
      var id = line.split(';')[0].trim().toLowerCase();
      if (id.length !== KEY_ID_LENGTH) continue;
      if (!/^[0-9a-f]+$/.test(id)) continue;
      out.push(id);
    }
    return out;
  }

  function isRevoked(text, keyId) {
    if (!keyId) return false;
    var ids = parseRevocationList(text);
    var target = String(keyId).toLowerCase();
    for (var i = 0; i < ids.length; i++) {
      if (ids[i] === target) return true;
    }
    return false;
  }

   

  function verifySignature(payloadBytes, signatureBytes, publicKeyBase64) {
    var api = subtle();
    if (!api) return Promise.reject(new Error('Нет поддержки WebCrypto'));
    var der = base64ToBytes(publicKeyBase64);
    return api.importKey(
      'spki', der,
      { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
      false, ['verify']
    ).then(function (key) {
      return api.verify('RSASSA-PKCS1-v1_5', key, signatureBytes, payloadBytes);
    });
  }

  
 
  function keyIdOf(rawKey) {
    var api = subtle();
    if (!api) return Promise.reject(new Error('Нет поддержки WebCrypto'));
    var bytes = new TextEncoder().encode(String(rawKey == null ? '' : rawKey).trim());
    return api.digest('SHA-256', bytes).then(function (buf) {
      return bytesToHex(new Uint8Array(buf));
    });
  }

   
  function matchingGeneration(payloadBytes, signatureBytes, trusted) {
    var chain = Promise.resolve('');
    for (var i = 0; i < trusted.length; i++) {
      (function (generation) {
        chain = chain.then(function (found) {
          if (found) return found;
          return verifySignature(payloadBytes, signatureBytes, generation.publicKeyBase64)
            .then(function (ok) { return ok ? generation.id : ''; })
            .catch(function () { return ''; });
        });
      })(trusted[i]);
    }
    return chain;
  }

   

  



 
  function verify(rawKey, options) {
    var opts = options || {};
    var trusted = opts.trusted && opts.trusted.length ? opts.trusted : TRUSTED;
    var today = opts.todayEpochDay;
    if (today === undefined || today === null) today = todayEpochDay();

    var parsed = parseKey(rawKey);
    if (!parsed.ok) return Promise.resolve(parsed);

    var revocationText = opts.revocationText || '';

    

 
    return keyIdOf(parsed.raw).then(function (keyId) {
      return keyIdOf(parsed.normalized).then(function (altKeyId) {
        var ids = altKeyId && altKeyId !== keyId ? [keyId, altKeyId] : [keyId];
        if (revocationText) {
          for (var i = 0; i < ids.length; i++) {
            if (isRevoked(revocationText, ids[i])) return fail('REVOKED');
          }
        }
        return checkPayload(parsed, today, trusted).then(function (payloadCheck) {
          if (!payloadCheck.ok) return payloadCheck;
          return matchingGeneration(parsed.payload, parsed.signature, trusted).then(function (generation) {
            if (!generation) return fail('BAD_SIGNATURE');
            var payload = payloadCheck.payload;
            if (isExpired(payload.expires, today)) return fail('EXPIRED');
            if (!matchesDevice(payload.devices, opts.deviceCode)) return fail('DEVICE_NOT_ALLOWED');
            return {
              ok: true,
              tag: payload.tag,
              issued: payload.issued,
              expires: payload.expires,
              devices: payload.devices,
              keyId: keyId,
              generation: generation
            };
          });
        });
      });
    }, function () {
       
      return fail('UNSUPPORTED');
    });
  }

   
  function checkPayload(parsed, today, trusted) {
    var payload = decodePayload(parsed.payload);
    var fields = payload.fields;
    if (fields.length !== PAYLOAD_FIELDS && fields.length !== PAYLOAD_FIELDS_WITH_DEVICES) {
      return Promise.resolve(fail('WRONG_PRODUCT'));
    }
    if (payload.product !== PRODUCT) return Promise.resolve(fail('WRONG_PRODUCT'));
    if (payload.issued === null || payload.expires === null) {
      return Promise.resolve(fail('WRONG_PRODUCT'));
    }
    if (payload.issued < 0 || payload.expires < 0 ||
        payload.issued > today + ISSUED_GRACE_DAYS) {
      return Promise.resolve(fail('WRONG_PRODUCT'));
    }
    if (!TAG_PATTERN.test(payload.tag)) return Promise.resolve(fail('WRONG_PRODUCT'));
    if (payload.devices.length > MAX_DEVICE_CODES) {
      return Promise.resolve(fail('WRONG_PRODUCT'));
    }
    

 
    for (var i = 0; i < payload.devices.length; i++) {
      if (!isValidDeviceCode(payload.devices[i])) {
        return Promise.resolve(fail('WRONG_PRODUCT'));
      }
    }
    payload.devices = payload.devices.map(normalizeDeviceCode);
    return Promise.resolve({ ok: true, payload: payload });
  }

  return {
    PREFIX: PREFIX,
    PRODUCT: PRODUCT,
    TRUSTED: TRUSTED,
    MESSAGES: MESSAGES,
    parseKey: parseKey,
    decodePayload: decodePayload,
    isExpired: isExpired,
    matchesDevice: matchesDevice,
    normalizeDeviceCode: normalizeDeviceCode,
    formatDeviceCode: formatDeviceCode,
    newDeviceCode: newDeviceCode,
    isValidDeviceCode: isValidDeviceCode,
    parseRevocationList: parseRevocationList,
    isRevoked: isRevoked,
    verifySignature: verifySignature,
    keyIdOf: keyIdOf,
    matchingGeneration: matchingGeneration,
    verify: verify,
    todayEpochDay: todayEpochDay
  };
});
