"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import GameShell, { SignInPrompt, Spinner } from "@/components/GameShell";
import { Badge, Button, Card, ErrorCard, Loader, cn } from "@/components/ui";
import { AuthError, englishTtsClip, errorMessage, getJson, lookTell, tts } from "@/lib/api";

/* --------------------------------------------------------------- Camera --- */

type Facing = "environment" | "user";
type CameraState = "off" | "starting" | "on" | "error";
type AuthState = "checking" | "in" | "out" | "error";

type Identified = { english: string; dangme: string };
type CaptureMode = "object" | "text";
type TextCapture = { text: string; dangme: string };

/** Longest edge sent to the vision model. Keeps uploads fast on mobile data. */
const MAX_EDGE = 1280;

function cameraErrorMessage(error: unknown): string {
  if (!window.isSecureContext) {
    return (
      "The camera only works on HTTPS or localhost. Open the app through its " +
      "https:// link (or on localhost) and try again."
    );
  }
  const name = error instanceof DOMException ? error.name : "";
  switch (name) {
    case "NotAllowedError":
    case "SecurityError":
      return (
        "Camera access was blocked. Open this site's permissions in your browser, " +
        "allow the camera, then try again."
      );
    case "NotFoundError":
    case "DevicesNotFoundError":
      return "No camera was found on this device. You can upload a photo instead.";
    case "NotReadableError":
    case "TrackStartError":
      return "The camera is busy in another app. Close the other app and try again.";
    case "OverconstrainedError":
      return "That camera is not available. Try the other camera, or upload a photo.";
    default:
      return "The camera could not start. Check the browser permission and try again.";
  }
}

function videoFrameToJpeg(video: HTMLVideoElement): Promise<Blob> {
  const width = video.videoWidth;
  const height = video.videoHeight;
  if (!width || !height) throw new Error("The camera is still warming up. Try again in a moment.");

  const scale = Math.min(1, MAX_EDGE / Math.max(width, height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.max(1, Math.round(height * scale));
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("This browser cannot capture the camera image.");
  ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("Could not capture that frame."))),
      "image/jpeg",
      0.86,
    );
  });
}

function imageFileToJpeg(file: File): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        const scale = Math.min(1, MAX_EDGE / Math.max(img.naturalWidth, img.naturalHeight));
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
        canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
        const ctx = canvas.getContext("2d");
        if (!ctx) throw new Error("This browser cannot read images.");
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        canvas.toBlob(
          (blob) => (blob ? resolve(blob) : reject(new Error("Could not read that image."))),
          "image/jpeg",
          0.86,
        );
      } catch (error) {
        reject(error);
      } finally {
        URL.revokeObjectURL(url);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("That file is not an image this browser can read."));
    };
    img.src = url;
  });
}

function cameraLabel(camera: CameraState): string {
  if (camera === "on") return "Live";
  if (camera === "starting") return "Starting";
  return "Camera off";
}

/* ------------------------------------------------------------------ Page --- */

export default function LookTellPage() {
  const [auth, setAuth] = useState<AuthState>("checking");
  const [authError, setAuthError] = useState<unknown>(null);

  const [facing, setFacing] = useState<Facing>("environment");
  const [camera, setCamera] = useState<CameraState>("off");
  const [cameraError, setCameraError] = useState<string | null>(null);

  const [shotUrl, setShotUrl] = useState<string | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [analyzeError, setAnalyzeError] = useState<string | null>(null);
  const [result, setResult] = useState<Identified | null>(null);
  const [mode, setMode] = useState<CaptureMode>("object");
  const [translateText, setTranslateText] = useState(false);
  const [textResult, setTextResult] = useState<TextCapture | null>(null);
  const [speaking, setSpeaking] = useState(false);
  const [speakError, setSpeakError] = useState<string | null>(null);
  const [outputLang, setOutputLang] = useState<"dangme" | "english" | "both">("both");

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const captureRef = useRef<HTMLInputElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const startIdRef = useRef(0);
  const analysisIdRef = useRef(0);
  const lastImageRef = useRef<Blob | null>(null);
  const shotUrlRef = useRef<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioUrlRef = useRef<string | null>(null);

  const stopCamera = useCallback(() => {
    startIdRef.current += 1;
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    setCamera("off");
  }, []);

  /**
   * Open the requested camera. Phones can usually run only one camera at a
   * time, so the caller closes the current one first. We never fall back to
   * the opposite camera: asking for the back camera and silently getting the
   * front one was why only the front camera ever worked.
   */
  const openCameraStream = useCallback(async (mode: Facing): Promise<MediaStream> => {
    const size = { width: { ideal: 1280 }, height: { ideal: 960 } };
    const blocked = (error: unknown) => {
      const name = error instanceof DOMException ? error.name : "";
      return name === "NotAllowedError" || name === "SecurityError";
    };
    const facingOf = (stream: MediaStream) =>
      stream.getVideoTracks()[0]?.getSettings().facingMode as string | undefined;

    let lastError: unknown = new Error("No camera available.");
    for (const [video, exact] of [
      [{ facingMode: { exact: mode }, ...size }, true],
      [{ facingMode: { exact: mode } }, true],
      [{ facingMode: mode, ...size }, false],
    ] as [MediaTrackConstraints, boolean][]) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: false, video });
        const actual = facingOf(stream);
        // An exact request only succeeds with a matching camera. A preferred
        // one may hand back any camera, so it must say which way it faces.
        if (actual === mode || (!actual && exact)) return stream;
        stream.getTracks().forEach((track) => track.stop());
      } catch (error) {
        if (blocked(error)) throw error;
        lastError = error;
      }
    }

    // Some phones ignore facingMode. Pick the camera by its name instead, or
    // by position: back cameras are usually listed after the front one.
    const cameras = (await navigator.mediaDevices.enumerateDevices()).filter(
      (device) => device.kind === "videoinput",
    );
    const wanted = mode === "environment" ? /back|rear|environment|world/i : /front|user|face|selfie/i;
    const named = cameras.filter((camera) => wanted.test(camera.label));
    // With one unnamed camera there is no second (back) camera to find.
    const ordered = named.length
      ? named
      : cameras.length < 2
        ? mode === "user"
          ? cameras
          : []
        : mode === "environment"
          ? [...cameras].reverse()
          : cameras;
    for (const camera of ordered) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: { deviceId: { exact: camera.deviceId }, ...size },
        });
        const actual = facingOf(stream);
        if (!actual || actual === mode) return stream;
        stream.getTracks().forEach((track) => track.stop());
      } catch (error) {
        if (blocked(error)) throw error;
        lastError = error;
      }
    }
    throw lastError;
  }, []);

  const startCamera = useCallback(
    async (mode: Facing = facing) => {
      if (!navigator.mediaDevices?.getUserMedia) {
        setCameraError(
          window.isSecureContext
            ? "This browser cannot open a camera. You can upload a photo instead."
            : cameraErrorMessage(new Error("insecure")),
        );
        setCamera("error");
        return;
      }

      const requestId = startIdRef.current + 1;
      startIdRef.current = requestId;
      setCameraError(null);
      setCamera("starting");

      let stream: MediaStream | null = null;
      try {
        // Close the current camera first: most phones cannot open a second
        // camera while one is running.
        streamRef.current?.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
        if (videoRef.current) videoRef.current.srcObject = null;
        stream = await openCameraStream(mode);

        // The user stopped or switched cameras while permission was pending.
        if (requestId !== startIdRef.current) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }

        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          if (videoRef.current.readyState < 1) {
            await new Promise<void>((resolve) => {
              const video = videoRef.current;
              if (!video) return resolve();
              const done = () => {
                video.removeEventListener("loadedmetadata", done);
                resolve();
              };
              video.addEventListener("loadedmetadata", done);
              window.setTimeout(done, 2500);
            });
          }
          await videoRef.current.play().catch(() => {});
        }
        setFacing(mode);
        setCamera("on");
      } catch (error) {
        if (requestId !== startIdRef.current) return;
        stream?.getTracks().forEach((track) => track.stop());
        setCameraError(cameraErrorMessage(error));
        setCamera("error");
      }
    },
    [facing, openCameraStream],
  );

  const checkAuth = useCallback(async () => {
    setAuth("checking");
    setAuthError(null);
    try {
      await getJson("/api/user");
      setAuth("in");
    } catch (error) {
      if (error instanceof AuthError) {
        setAuth("out");
      } else {
        setAuthError(error);
        setAuth("error");
      }
    }
  }, []);

  useEffect(() => {
    void checkAuth();
  }, [checkAuth]);

  useEffect(() => {
    if (auth !== "in") stopCamera();
  }, [auth, stopCamera]);

  useEffect(() => {
    return () => {
      startIdRef.current += 1;
      analysisIdRef.current += 1;
      streamRef.current?.getTracks().forEach((track) => track.stop());
      if (shotUrlRef.current) URL.revokeObjectURL(shotUrlRef.current);
      if (audioUrlRef.current) URL.revokeObjectURL(audioUrlRef.current);
      audioRef.current?.pause();
    };
  }, []);

  function showShot(blob: Blob) {
    if (shotUrlRef.current) URL.revokeObjectURL(shotUrlRef.current);
    const url = URL.createObjectURL(blob);
    shotUrlRef.current = url;
    setShotUrl(url);
  }

  async function analyze(image: Blob, options?: { translate?: boolean }) {
    const analysisId = analysisIdRef.current + 1;
    analysisIdRef.current = analysisId;
    lastImageRef.current = image;
    const wantsTranslation =
      mode === "text" ? (options?.translate ?? translateText) : false;
    setAnalyzing(true);
    setAnalyzeError(null);
    setResult(null);
    setTextResult(null);
    setSpeakError(null);

    try {
      const data = await lookTell(image, {
        mode,
        translate: wantsTranslation,
      });
      if (analysisId !== analysisIdRef.current) return;
      if (!data.success) {
        throw new Error(
          data.error ||
            (mode === "text"
              ? "Could not read that text."
              : "Could not identify that object."),
        );
      }

      if (mode === "text") {
        const recognised = (data.text || data.english_text || "").trim();
        if (!recognised) {
          throw new Error("No readable text was found. Fill the frame with the page.");
        }
        setTextResult({
          text: recognised,
          dangme: (data.dangme_text || "").trim(),
        });
        return;
      }

      const english = (data.english_label || data.label || "").trim();
      const dangme = (data.dangme_label || "").trim();
      if (!english) throw new Error("Could not identify that object. Try a clearer photo.");

      setResult({ english, dangme: dangme || english });
    } catch (error) {
      if (analysisId !== analysisIdRef.current) return;
      if (error instanceof AuthError) {
        setAuth("out");
      } else {
        setAnalyzeError(
          errorMessage(
            error,
            mode === "text"
              ? "Could not read that text. Try again."
              : "Could not identify that object. Try again.",
          ),
        );
      }
    } finally {
      if (analysisId === analysisIdRef.current) setAnalyzing(false);
    }
  }

  async function capture() {
    const video = videoRef.current;
    if (!video || camera !== "on" || analyzing) return;
    try {
      const blob = await videoFrameToJpeg(video);
      showShot(blob);
      await analyze(blob);
    } catch (error) {
      setAnalyzeError(errorMessage(error, "Could not capture that frame."));
    }
  }

  async function onPickFile(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setAnalyzeError("Please choose a photo (JPG, PNG or WebP).");
      return;
    }
    try {
      const blob = await imageFileToJpeg(file);
      showShot(blob);
      await analyze(blob);
    } catch (error) {
      setAnalyzeError(errorMessage(error, "That image could not be read."));
    }
  }

  function resetShot() {
    analysisIdRef.current += 1;
    setAnalyzing(false);
    setResult(null);
    setTextResult(null);
    setAnalyzeError(null);
    setSpeakError(null);
    lastImageRef.current = null;
    if (shotUrlRef.current) URL.revokeObjectURL(shotUrlRef.current);
    shotUrlRef.current = null;
    setShotUrl(null);
  }

  function switchMode(next: CaptureMode) {
    if (next === mode) return;
    setMode(next);
    resetShot();
  }

  function toggleTranslateText(next: boolean) {
    setTranslateText(next);
    if (mode === "text" && lastImageRef.current && textResult) {
      void analyze(lastImageRef.current, { translate: next });
    }
  }

  function retryAnalysis() {
    if (lastImageRef.current) void analyze(lastImageRef.current);
  }

  function stopAudio() {
    audioRef.current?.pause();
    audioRef.current = null;
    if (audioUrlRef.current) {
      URL.revokeObjectURL(audioUrlRef.current);
      audioUrlRef.current = null;
    }
  }

  async function speak() {
    if (!result || speaking) return;
    stopAudio();
    setSpeakError(null);
    setSpeaking(true);
    try {
      if (outputLang === "dangme" || outputLang === "both") {
        const url = await tts(result.dangme, "adult-female", 0.9);
        audioUrlRef.current = url;
        const audio = new Audio(url);
        audioRef.current = audio;
        audio.onended = () => setSpeaking(false);
        audio.onerror = () => {
          setSpeaking(false);
          setSpeakError("Could not play that word. Try again.");
        };
        await audio.play();
      }
      // For "english" or "both", the English label is spoken after the Dangme word.
      if ((outputLang === "english" || outputLang === "both") && result.english && result.english.trim() !== result.dangme.trim()) {
        await new Promise((resolve) => setTimeout(resolve, 700));
        const clip = await englishTtsClip(result.english.trim(), "en-NG-EzinneNeural", 1.0);
        audioUrlRef.current = clip.url;
        const audio = new Audio(clip.url);
        audioRef.current = audio;
        audio.onended = () => setSpeaking(false);
        audio.onerror = () => {
          setSpeaking(false);
          setSpeakError("Could not play the English name.");
        };
        await audio.play();
      } else if (outputLang === "english" && !result.dangme.trim()) {
        const clip = await englishTtsClip(result.english.trim(), "en-NG-EzinneNeural", 1.0);
        audioUrlRef.current = clip.url;
        const audio = new Audio(clip.url);
        audioRef.current = audio;
        audio.onended = () => setSpeaking(false);
        await audio.play();
      }
    } catch (error) {
      setSpeaking(false);
      setSpeakError(errorMessage(error, "Could not play that word."));
    }
  }

  const switchCamera = (mode: Facing) => {
    if (camera === "starting" || mode === facing) return;
    void startCamera(mode);
  };

  async function speakCapturedText() {
    if (!textResult || speaking) return;
    const spoken = (textResult.dangme || textResult.text).trim();
    if (!spoken) return;
    if (spoken.length > 600) {
      setSpeakError("That text is too long to read aloud. Capture a shorter section.");
      return;
    }
    stopAudio();
    setSpeakError(null);
    setSpeaking(true);
    try {
      if (textResult.dangme) {
        const url = await tts(spoken, "adult-female", 0.9);
        audioUrlRef.current = url;
        const audio = new Audio(url);
        audioRef.current = audio;
        audio.onended = () => setSpeaking(false);
        audio.onerror = () => {
          setSpeaking(false);
          setSpeakError("Could not play that text. Try again.");
        };
        await audio.play();
      } else {
        const clip = await englishTtsClip(spoken, "en-NG-EzinneNeural", 1.0);
        audioUrlRef.current = clip.url;
        const audio = new Audio(clip.url);
        audioRef.current = audio;
        audio.onended = () => setSpeaking(false);
        audio.onerror = () => {
          setSpeaking(false);
          setSpeakError("Could not play that text. Try again.");
        };
        await audio.play();
      }
    } catch (error) {
      setSpeaking(false);
      setSpeakError(errorMessage(error, "Could not play that text."));
    }
  }

  const cameraButtonLabel = (mode: Facing) => (mode === "environment" ? "Back camera" : "Front camera");

  return (
    <GameShell
      title="Look & Tell"
      subtitle="Point your camera at an object to learn its Dangme name, or at printed text to read and translate it."
      emoji="📸"
    >
      {auth === "checking" && <Spinner label="Checking your session…" />}

      {auth === "out" && (
        <SignInPrompt message="Sign in to use Look & Tell." />
      )}

      {auth === "error" && (
        <ErrorCard
          error={authError}
          onRetry={checkAuth}
          title="Could not check your session"
        />
      )}

      {auth === "in" && (
        <>
          <Card className="overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-3 sm:px-5">
              <div
                role="tablist"
                aria-label="Look and Tell mode"
                className="rounded-full border border-line bg-elevated/60 p-0.5"
              >
                {(["object", "text"] as const).map((option) => (
                  <button
                    key={option}
                    type="button"
                    role="tab"
                    aria-selected={mode === option}
                    onClick={() => switchMode(option)}
                    className={cn(
                      "rounded-full px-3 py-1.5 text-xs font-semibold transition-colors",
                      mode === option
                        ? "bg-accent text-on-accent"
                        : "text-muted hover:text-fg",
                    )}
                  >
                    {option === "object" ? "Object" : "Text"}
                  </button>
                ))}
              </div>
              <p className="text-[11px] text-subtle">
                {mode === "object"
                  ? "Name one object in Dangme."
                  : "Read a page, sign or label."}
              </p>
            </div>

            <div className="relative aspect-[4/3] w-full bg-ink-900">
              <video
                ref={videoRef}
                muted
                playsInline
                autoPlay
                className={cn(
                  "absolute inset-0 h-full w-full object-cover transition-opacity duration-300",
                  camera === "on" ? "opacity-100" : "opacity-0",
                )}
              />

              {shotUrl && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={shotUrl}
                  alt="The frame you captured"
                  className="absolute inset-0 h-full w-full object-cover"
                />
              )}

              {!shotUrl && camera !== "on" && (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 px-8 text-center text-white/80">
                  
                  <p className="max-w-xs text-sm font-medium">
                    {camera === "starting"
                      ? "Opening the camera…"
                      : camera === "error"
                        ? "The camera could not start."
                        : mode === "text"
                          ? "Start the camera, then fill the frame with the text."
                          : "Start the camera, then frame one object."}
                  </p>
                </div>
              )}

              {camera === "on" && !shotUrl && (
                <div aria-hidden className="pointer-events-none absolute inset-5">
                  <span className="absolute left-0 top-0 h-8 w-8 rounded-tl-2xl border-l-4 border-t-4 border-white/80" />
                  <span className="absolute right-0 top-0 h-8 w-8 rounded-tr-2xl border-r-4 border-t-4 border-white/80" />
                  <span className="absolute bottom-0 left-0 h-8 w-8 rounded-bl-2xl border-b-4 border-l-4 border-white/80" />
                  <span className="absolute bottom-0 right-0 h-8 w-8 rounded-br-2xl border-b-4 border-r-4 border-white/80" />
                </div>
              )}

              <span
                className={cn(
                  "absolute left-3 top-3 rounded-full px-2.5 py-1 text-[11px] font-bold backdrop-blur",
                  camera === "on" ? "bg-kente-500/90 text-white" : "bg-black/50 text-white/75",
                )}
              >
                {cameraLabel(camera)}
              </span>
            </div>

            <div className="p-4 sm:p-5">
              <div className="flex flex-wrap items-center gap-2">
                {camera === "on" && (
                  <Button onClick={() => void capture()} disabled={analyzing}>
                    {analyzing ? <Loader size="sm" /> : null}
                    {mode === "text"
                      ? analyzing
                        ? "Reading…"
                        : "Read text"
                      : analyzing
                        ? "Identifying…"
                        : "Capture"}
                  </Button>
                )}

                {(["environment", "user"] as Facing[]).map((mode) => {
                  const active = camera === "on" && facing === mode;
                  return (
                    <Button
                      key={mode}
                      variant={active ? "primary" : "secondary"}
                      onClick={() => switchCamera(mode)}
                      disabled={camera === "starting" || active}
                      aria-pressed={active}
                    >
                      
                      {cameraButtonLabel(mode)}
                      {active ? " ✓" : ""}
                    </Button>
                  );
                })}

                <Button variant="secondary" onClick={() => fileRef.current?.click()} disabled={analyzing}>
                  Upload photo
                </Button>

                {camera === "on" && (
                  <Button variant="ghost" onClick={stopCamera}>
                    Stop camera
                  </Button>
                )}

                {shotUrl && (
                  <Button variant="ghost" onClick={resetShot} disabled={analyzing}>
                    Clear photo
                  </Button>
                )}
              </div>

              {mode === "text" && (
                <div className="mt-3 space-y-2">
                  <label className="flex items-start gap-2 text-sm text-muted">
                    <input
                      type="checkbox"
                      checked={translateText}
                      onChange={(event) => toggleTranslateText(event.target.checked)}
                      className="mt-0.5 h-4 w-4 rounded border-line accent-clay-600"
                    />
                    <span>
                      <span className="font-semibold text-fg">Also translate to Dangme</span>
                      <span className="block text-xs text-subtle">
                        Optional. The captured text is always shown.
                      </span>
                    </span>
                  </label>
                  <p className="text-xs text-muted">
                    Works best with clear printed text: a book page, a sign or a worksheet.
                  </p>
                </div>
              )}

              {camera === "off" && (
                <p className="mt-3 text-xs text-muted">
                  {mode === "text"
                    ? "Start the camera and fill the frame with the text, or upload a photo of the page."
                    : "Choose the back camera for objects, or the front camera for selfies — or upload a photo from your device."}
                </p>
              )}

              {camera === "error" && cameraError && (
                <div className="mt-4 rounded-2xl border border-warning-500/40 bg-warning-500/10 px-4 py-3 text-sm">
                  <p className="font-bold text-fg">Camera unavailable</p>
                  <p className="mt-1 text-muted">{cameraError}</p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Button size="sm" variant="secondary" onClick={() => void startCamera(facing)}>
                      Try again
                    </Button>
                    <Button size="sm" variant="secondary" onClick={() => fileRef.current?.click()}>
                      Upload a photo instead
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => captureRef.current?.click()}>
                      Use device camera
                    </Button>
                  </div>
                </div>
              )}

              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(event) => void onPickFile(event)}
              />
              {/* Native camera fallback for browsers where getUserMedia is blocked. */}
              <input
                ref={captureRef}
                type="file"
                accept="image/*"
                capture={facing === "environment" ? "environment" : "user"}
                className="hidden"
                onChange={(event) => void onPickFile(event)}
              />
            </div>
          </Card>

          {(analyzing || analyzeError || result || textResult) && (
            <Card className="mt-5 p-5 sm:p-6">
              {analyzing && (
                <div className="flex flex-col items-center gap-3 py-6 text-center">
                  <Spinner label={mode === "text" ? "Reading your photo…" : "Looking at your photo…"} />
                  <p className="text-sm text-muted">
                    {mode === "text"
                      ? "Copying the text exactly as it appears."
                      : "Naming the object and finding its Dangme word."}
                  </p>
                </div>
              )}

              {!analyzing && analyzeError && (
                <div className="py-2 text-center">
                  <span className="mx-auto mb-3 grid h-12 w-12 place-items-center rounded-2xl border border-line bg-elevated text-2xl">
                    ⚠️
                  </span>
                  <p className="font-bold text-fg">
                    {mode === "text" ? "Could not read that text" : "Could not identify that"}
                  </p>
                  <p className="mx-auto mt-1 max-w-sm text-sm text-muted">{analyzeError}</p>
                  <div className="mt-4 flex flex-wrap justify-center gap-2">
                    <Button variant="secondary" size="sm" onClick={retryAnalysis}>
                      Try again
                    </Button>
                    <Button variant="ghost" size="sm" onClick={resetShot}>
                      Choose another photo
                    </Button>
                  </div>
                </div>
              )}

              {!analyzing && textResult && (
                <div>
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-accent">
                        Text captured
                      </p>
                      <p className="mt-1 text-sm text-muted">
                        Read exactly as it appears in the photo.
                      </p>
                    </div>
                    <Badge tone="success">Captured</Badge>
                  </div>

                  <div className="mt-4 max-h-80 overflow-y-auto rounded-2xl border border-line bg-elevated/60 p-4">
                    <p className="whitespace-pre-wrap break-words text-base leading-7 text-fg">
                      {textResult.text}
                    </p>
                  </div>

                  {translateText && (
                    <div className="mt-4 rounded-2xl border border-line bg-surface p-4">
                      <p className="text-xs font-bold text-subtle">
                        In Dangme
                      </p>
                      {textResult.dangme ? (
                        <p className="dialect mt-1 whitespace-pre-wrap break-words text-xl font-semibold leading-8 text-accent">
                          {textResult.dangme}
                        </p>
                      ) : (
                        <p className="mt-1 text-sm text-muted">
                          No Dangme translation was returned for this text.
                        </p>
                      )}
                    </div>
                  )}

                  <div className="mt-4 flex flex-wrap items-center gap-2">
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => void speakCapturedText()}
                      disabled={speaking}
                    >
                      {speaking ? <Loader size="xs" /> : <span aria-hidden>🔊</span>}
                      {speaking ? "Playing…" : "Hear it"}
                    </Button>
                    <Button variant="ghost" size="sm" onClick={resetShot}>
                      Read another page
                    </Button>
                  </div>
                  {speakError && <p className="mt-2 text-xs text-danger-500">{speakError}</p>}
                </div>
              )}

              {!analyzing && result && (
                <div>
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-accent">
                        You are looking at
                      </p>
                      <p className="mt-1 break-words text-2xl font-extrabold text-fg sm:text-3xl">
                        {result.english}
                      </p>
                    </div>
                    <Badge tone="success">Identified</Badge>
                  </div>

                  <div className="mt-5 rounded-2xl border border-line bg-elevated/60 p-5 text-center">
                    <p className="text-xs font-bold text-subtle">
                      In Dangme
                    </p>
                    <p className="dialect mt-1 break-words text-3xl font-bold text-accent sm:text-4xl">
                      {result.dangme}
                    </p>
                    {result.dangme.trim().toLowerCase() === result.english.trim().toLowerCase() && (
                      <p className="mt-2 text-xs text-muted">
                        No Dangme entry was found for this word yet — try another object.
                      </p>
                    )}

                    <div className="mt-4 flex flex-wrap justify-center items-center gap-2">
                      <div className="rounded-full border border-line bg-elevated/60 p-0.5">
                        {(["dangme", "english", "both"] as const).map((opt) => (
                          <button
                            key={opt}
                            type="button"
                            onClick={() => setOutputLang(opt)}
                            className={cn(
                              "rounded-full px-3 py-1 text-[11px] font-semibold capitalize transition-colors",
                              outputLang === opt ? "bg-accent text-on-accent" : "text-muted hover:text-fg",
                            )}
                          >
                            {opt}
                          </button>
                        ))}
                      </div>
                      <Button variant="secondary" size="sm" onClick={() => void speak()} disabled={speaking}>
                        {speaking ? (
                          <Loader size="xs" />
                        ) : (
                          <span aria-hidden>🔊</span>
                        )}
                        {speaking ? "Playing…" : "Hear it"}
                      </Button>
                      <Button variant="ghost" size="sm" onClick={resetShot}>
                        Scan something else
                      </Button>
                    </div>
                    {speakError && <p className="mt-2 text-xs text-danger-500">{speakError}</p>}
                  </div>
                </div>
              )}
            </Card>
          )}

          <Card className="mt-5 p-5">
            <p className="text-sm font-bold text-fg">For better recognition</p>
            <ul className="mt-2 grid gap-2 text-sm text-muted sm:grid-cols-3">
              {mode === "text" ? (
                <>
                  <li>Use even light and avoid glare on the page.</li>
                  <li>Fill the frame with the text you need.</li>
                  <li>Hold steady for a moment before capturing.</li>
                </>
              ) : (
                <>
                  <li>Use good light and avoid strong shadows.</li>
                  <li>Keep one object in the frame, close to the camera.</li>
                  <li>Hold steady for a moment before capturing.</li>
                </>
              )}
            </ul>
            <p className="mt-3 text-xs text-subtle">
              The photo is sent to the recognition service and is not saved by this page.
            </p>
          </Card>
        </>
      )}
    </GameShell>
  );
}
