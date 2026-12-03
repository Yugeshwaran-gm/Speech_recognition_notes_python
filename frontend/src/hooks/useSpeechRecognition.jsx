import { useEffect, useRef, useState } from "react";

const INTERIM_STALL_MS = 2500;
const FLUSH_FALLBACK_MS = 450;

export const useSpeechRecognition = (onFinalResult, setLivePreview) => {
    const callbackRef = useRef(onFinalResult);
    const livePreviewRef = useRef(setLivePreview);
    const recognitionRef = useRef(null);
    const lastInterimRef = useRef("");
    const watchdogTimerRef = useRef(null);
    const fallbackTimerRef = useRef(null);
    const [recognition, setRecognition] = useState(null);

    // Keep the callbacks fresh without recreating recognition
    useEffect(() => {
        callbackRef.current = onFinalResult;
        livePreviewRef.current = setLivePreview;
    }, [onFinalResult, setLivePreview]);

    useEffect(() => {
        const SpeechRecognition =
            window.SpeechRecognition || window.webkitSpeechRecognition;

        if (!SpeechRecognition) return undefined;

        const clearTimers = () => {
            if (watchdogTimerRef.current) {
                clearTimeout(watchdogTimerRef.current);
                watchdogTimerRef.current = null;
            }
            if (fallbackTimerRef.current) {
                clearTimeout(fallbackTimerRef.current);
                fallbackTimerRef.current = null;
            }
        };

        const flushPendingInterim = () => {
            const pending = lastInterimRef.current.trim();
            if (!pending) return;
            lastInterimRef.current = "";
            if (livePreviewRef.current) livePreviewRef.current("");
            if (callbackRef.current) callbackRef.current(pending);
        };

        const recognition = new SpeechRecognition();
        recognition.continuous = true;
        recognition.interimResults = true;
        recognition.lang = "en-US";

        recognition.onresult = (event) => {
            let interim = "";
            let final = "";

            for (let i = event.resultIndex; i < event.results.length; i++) {
                const transcript = event.results[i][0].transcript;

                if (event.results[i].isFinal) {
                    final += transcript + " ";
                } else {
                    interim += transcript;
                }
            }

            if (final.trim()) {
                clearTimers();
                lastInterimRef.current = "";
                if (livePreviewRef.current) livePreviewRef.current("");
                if (callbackRef.current) {
                    callbackRef.current(final.trim());
                }
            }

            const cleanInterim = interim.trim();
            if (cleanInterim) {
                lastInterimRef.current = cleanInterim;
                if (livePreviewRef.current) livePreviewRef.current(interim);

                // Reset stall watchdog: if noise prevents finalization, stop() flushes & restarts cleanly
                clearTimers();
                watchdogTimerRef.current = setTimeout(() => {
                    try {
                        recognition.stop();
                    } catch {
                        // Ignore if already stopped
                    }
                    fallbackTimerRef.current = setTimeout(flushPendingInterim, FLUSH_FALLBACK_MS);
                }, INTERIM_STALL_MS);
            } else if (!final.trim()) {
                if (livePreviewRef.current) livePreviewRef.current("");
            }
        };

        recognition.onerror = (e) => {
            clearTimers();
            // Ignore 'no-speech' timeout - it's expected when user pauses
            if (e.error === "no-speech") {
                return;
            }
            // Only log actual errors
            if (e.error !== "aborted") {
                console.error("Speech recognition error:", e.error, e);
            }
        };

        recognitionRef.current = recognition;
        setRecognition(recognition);

        return () => {
            clearTimers();
            lastInterimRef.current = "";
            recognition.onresult = null;
            recognition.onerror = null;
            recognition.onend = null;
            recognition.abort?.();
            recognitionRef.current = null;
            setRecognition(null);
        };
    }, []);

    return recognition;
};
