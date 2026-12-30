// Talks to our own server, which talks to NAFDAC (Greenbook + public alerts) and the photo reader.
async function asJson(res) {
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.error || 'Something went wrong. Please try again.');
  return body;
}

export async function checkMedicine(nrn, name, expiry = '') {
  const params = new URLSearchParams({ nrn, name, expiry });
  return asJson(await fetch(`/api/check?${params}`, { signal: AbortSignal.timeout(25000) }));
}

export async function scanPack(dataUrl) {
  return asJson(await fetch('/api/scan', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ image: dataUrl }), signal: AbortSignal.timeout(55000),
  }));
}

export async function checkAlert(message) {
  return asJson(await fetch('/api/alert', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message }), signal: AbortSignal.timeout(25000),
  }));
}

export async function latestAlerts() {
  return asJson(await fetch('/api/alerts/latest', { signal: AbortSignal.timeout(20000) }));
}

// Phone photos are big (3–8 MB). Shrink to at most 1280px as a JPEG before sending:
// faster on mobile data, still sharp enough to read small print.
export function shrinkPhoto(file, maxSide = 1280) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL('image/jpeg', 0.8));
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("We couldn't open that photo. Try another one.")); };
    img.src = url;
  });
}

// Free servers sleep when nobody uses them. A quick ping wakes ours up early.
export function wakeServer() {
  return fetch('/api/health').then((r) => r.json()).catch(() => ({}));
}
