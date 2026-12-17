import CryptoJS from 'crypto-js';


function getDailyKey() {
    const today = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    return CryptoJS.SHA256(`${today}`);
}

export function encryptData(data) {
    const key = getDailyKey();
    const iv = CryptoJS.lib.WordArray.random(16);

    const encrypted = CryptoJS.AES.encrypt(
        JSON.stringify(data),
        key,
        {
            iv,
            padding: CryptoJS.pad.Pkcs7,
            mode: CryptoJS.mode.CBC,
        }
    );

    const result = iv.concat(encrypted.ciphertext);
    return CryptoJS.enc.Base64.stringify(result);
}

export function decryptData(base64) {
    const raw = CryptoJS.enc.Base64.parse(base64);
    const iv = CryptoJS.lib.WordArray.create(raw.words.slice(0, 4));
    const cipher = CryptoJS.lib.WordArray.create(raw.words.slice(4));

    const key = getDailyKey();

    const decrypted = CryptoJS.AES.decrypt(
        { ciphertext: cipher },
        key,
        {
            iv,
            padding: CryptoJS.pad.Pkcs7,
            mode: CryptoJS.mode.CBC,
        }
    );

    return JSON.parse(decrypted.toString(CryptoJS.enc.Utf8));
}
