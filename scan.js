import jsQR from "jsqr";
window.scanPortal = async function (root, input, submit, button) {
  button.disabled = true;
  const video = document.createElement("video");
  video.muted = true;
  video.playsInline = true;
  video.style.cssText =
    "width:100%;max-height:36dvh;border-radius:16px;background:#201733";
  button.before(video);
  const status = document.createElement("div");
  status.role = "status";
  status.textContent = "Point the camera at the Portal invite.";
  button.before(status);
  const cancel = document.createElement("button");
  cancel.textContent = "Stop camera";
  button.before(cancel);
  let stream,
    timer,
    stopped = false;
  const dialog = root.closest("dialog");
  const observer = new MutationObserver(() => {
    if (!video.isConnected) stop();
  });
  function stop() {
    stopped = true;
    clearTimeout(timer);
    observer.disconnect();
    dialog.removeEventListener("close", stop);
    document.removeEventListener("visibilitychange", stop);
    stream?.getTracks().forEach((t) => t.stop());
    video.srcObject = null;
    video.remove();
    status.remove();
    cancel.remove();
    button.disabled = false;
  }
  observer.observe(root, { childList: true });
  dialog.addEventListener("close", stop);
  document.addEventListener("visibilitychange", stop);
  cancel.onclick = stop;
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: { facingMode: { ideal: "environment" } },
    });
    if (stopped) return stop();
    video.srcObject = stream;
    await video.play();
    const frame = document.createElement("canvas"),
      ctx = frame.getContext("2d", { willReadFrequently: true });
    function read() {
      if (stopped) return;
      const w = video.videoWidth,
        h = video.videoHeight;
      if (w && h) {
        const ratio = Math.min(1, 800 / Math.max(w, h));
        frame.width = Math.round(w * ratio);
        frame.height = Math.round(h * ratio);
        ctx.drawImage(video, 0, 0, frame.width, frame.height);
        const qr = jsQR(
          ctx.getImageData(0, 0, frame.width, frame.height).data,
          frame.width,
          frame.height,
        );
        if (qr) {
          if (
            qr.data.startsWith(location.origin + "/#") &&
            /^\d{6}$/.test(qr.data.slice(location.origin.length + 2))
          ) {
            stop();
            input.value = qr.data;
            input.setCustomValidity("");
            submit.click();
            return;
          }
          status.textContent = "Use an Invite QR code from this Portal site.";
        }
      }
      timer = setTimeout(read, 180);
    }
    read();
  } catch {
    if (stopped) return;
    stop();
    button.before(status);
    status.textContent =
      "Camera unavailable. Allow camera access in browser settings or enter your Space code.";
  }
};

window.readInviteImage = async function(file) {
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src=url;
    await image.decode();
    const scale=Math.min(1,1600/Math.max(image.naturalWidth,image.naturalHeight));
    const canvas=document.createElement("canvas");
    canvas.width=Math.round(image.naturalWidth*scale);
    canvas.height=Math.round(image.naturalHeight*scale);
    const ctx=canvas.getContext("2d");
    ctx.drawImage(image,0,0,canvas.width,canvas.height);
    const result=jsQR(ctx.getImageData(0,0,canvas.width,canvas.height).data,canvas.width,canvas.height);
    if (!result?.data.startsWith(location.origin+"/#") || !/^\d{6}$/.test(result.data.slice(location.origin.length+2))) throw Error();
    return result.data;
  } finally { URL.revokeObjectURL(url); }
};
