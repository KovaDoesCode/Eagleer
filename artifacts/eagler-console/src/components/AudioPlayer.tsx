import { useEffect, useRef, useState, type ChangeEvent, type FormEvent, type PointerEvent as ReactPointerEvent } from "react";
import { ChevronDown, FastForward, Minus, Music2, Pause, Play, Rewind, RotateCcw, Search, Upload, X } from "lucide-react";

const BAR_COUNT = 32;
const FADE_DURATION_SECONDS = 1;
const FADE_DURATION_MS = FADE_DURATION_SECONDS * 1000;

interface GainRamp {
  startTime: number;
  endTime: number;
  startValue: number;
  targetValue: number;
}

interface YouTubeTrack {
  id: string;
  title: string;
  channelTitle: string;
  thumbnailUrl: string;
}

interface YouTubeSearchResponse {
  items?: Array<{
    id?: { videoId?: string };
    snippet?: {
      title?: string;
      channelTitle?: string;
      thumbnails?: {
        medium?: { url?: string };
        default?: { url?: string };
      };
    };
  }>;
}

interface AudioPlayerProps {
  isHome: boolean;
}

const YOUTUBE_API_KEY = import.meta.env.VITE_YOUTUBE_API_KEY;

const formatTime = (time: number) => {
  if (!Number.isFinite(time) || time < 0) return "0:00";
  const minutes = Math.floor(time / 60);
  const seconds = Math.floor(time % 60).toString().padStart(2, "0");
  return `${minutes}:${seconds}`;
};

export function AudioPlayer({ isHome }: AudioPlayerProps) {
  const playerRef = useRef<HTMLDivElement>(null);
  const dragOffsetRef = useRef<{ x: number; y: number } | null>(null);
  const audioRef = useRef<HTMLAudioElement>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const gainNodeRef = useRef<GainNode | null>(null);
  const gainRampRef = useRef<GainRamp | null>(null);
  const gainLevelRef = useRef(0);
  const spectrumRef = useRef(new Uint8Array(0));
  const animationFrameRef = useRef<number | null>(null);
  const objectUrlRef = useRef<string | null>(null);
  const pauseTimerRef = useRef<number | null>(null);
  const pauseRequestRef = useRef(0);
  const [bars, setBars] = useState<number[]>(() => Array(BAR_COUNT).fill(0));
  const [visualizerOpacity, setVisualizerOpacity] = useState(0);
  const [trackName, setTrackName] = useState("Default.mp3");
  const [isPlaying, setIsPlaying] = useState(false);
  const [audioError, setAudioError] = useState("");
  const [isHidden, setIsHidden] = useState(true);
  const [isExpanded, setIsExpanded] = useState(false);
  const [duration, setDuration] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const [position, setPosition] = useState<{ left: number; top: number } | null>(null);
  const [isCatalogOpen, setIsCatalogOpen] = useState(false);
  const [catalogQuery, setCatalogQuery] = useState("");
  const [catalogResults, setCatalogResults] = useState<YouTubeTrack[]>([]);
  const [selectedVideo, setSelectedVideo] = useState<YouTubeTrack | null>(null);
  const [isSearching, setIsSearching] = useState(false);
  const [catalogError, setCatalogError] = useState("");

  const stopVisualizer = () => {
    if (animationFrameRef.current !== null) {
      cancelAnimationFrame(animationFrameRef.current);
      animationFrameRef.current = null;
    }
    setBars(Array(BAR_COUNT).fill(0));
    setVisualizerOpacity(0);
  };

  const getGainAt = (time: number) => {
    const ramp = gainRampRef.current;
    if (!ramp) return gainLevelRef.current;

    const progress = Math.max(0, Math.min(1, (time - ramp.startTime) / (ramp.endTime - ramp.startTime)));
    const value = ramp.startValue + (ramp.targetValue - ramp.startValue) * progress;
    if (progress === 1) {
      gainLevelRef.current = ramp.targetValue;
      gainRampRef.current = null;
    }
    return value;
  };

  const cancelPendingPause = () => {
    pauseRequestRef.current += 1;
    if (pauseTimerRef.current !== null) {
      window.clearTimeout(pauseTimerRef.current);
      pauseTimerRef.current = null;
    }
  };

  const fadeGainTo = (target: number) => {
    const audioContext = audioContextRef.current;
    const gainNode = gainNodeRef.current;
    if (!audioContext || !gainNode) return;

    const now = audioContext.currentTime;
    const startValue = getGainAt(now);

    gainNode.gain.cancelScheduledValues(now);
    gainNode.gain.setValueAtTime(startValue, now);
    gainNode.gain.linearRampToValueAtTime(target, now + FADE_DURATION_SECONDS);
    gainLevelRef.current = startValue;
    gainRampRef.current = {
      startTime: now,
      endTime: now + FADE_DURATION_SECONDS,
      startValue,
      targetValue: target,
    };
  };

  const setGainImmediately = (value: number) => {
    const audioContext = audioContextRef.current;
    const gainNode = gainNodeRef.current;
    if (!audioContext || !gainNode) return;

    const now = audioContext.currentTime;
    gainNode.gain.cancelScheduledValues(now);
    gainNode.gain.setValueAtTime(value, now);
    gainLevelRef.current = value;
    gainRampRef.current = null;
  };

  const startDragging = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.button !== 0 || (event.target instanceof Element && event.target.closest("button"))) return;
    const bounds = playerRef.current?.getBoundingClientRect();
    if (!bounds) return;

    event.preventDefault();
    dragOffsetRef.current = { x: event.clientX - bounds.left, y: event.clientY - bounds.top };
    setPosition({ left: bounds.left, top: bounds.top });
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const drag = (event: ReactPointerEvent<HTMLDivElement>) => {
    const offset = dragOffsetRef.current;
    const bounds = playerRef.current?.getBoundingClientRect();
    if (!offset || !bounds) return;

    setPosition({
      left: Math.max(0, Math.min(window.innerWidth - bounds.width, event.clientX - offset.x)),
      top: Math.max(0, Math.min(window.innerHeight - bounds.height, event.clientY - offset.y)),
    });
  };

  const stopDragging = () => {
    dragOffsetRef.current = null;
  };

  const seekTo = (time: number) => {
    const audio = audioRef.current;
    if (!audio || !Number.isFinite(audio.duration)) return;

    const nextTime = Math.max(0, Math.min(audio.duration, time));
    audio.currentTime = nextTime;
    setCurrentTime(nextTime);
  };

  const searchYouTube = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const query = catalogQuery.trim();
    if (!query) {
      setCatalogError("Enter a song or artist to search.");
      return;
    }
    if (!YOUTUBE_API_KEY) {
      setCatalogError("Set VITE_YOUTUBE_API_KEY in artifacts/eagler-console/.env.local to search YouTube.");
      return;
    }

    setIsSearching(true);
    setCatalogError("");
    try {
      const url = new URL("https://youtube.googleapis.com/youtube/v3/search");
      url.search = new URLSearchParams({
        part: "snippet",
        q: query,
        type: "video",
        videoCategoryId: "10",
        videoEmbeddable: "true",
        maxResults: "12",
        key: YOUTUBE_API_KEY,
      }).toString();
      const response = await fetch(url);
      if (!response.ok) throw new Error("YouTube search request failed.");

      const data = await response.json() as YouTubeSearchResponse;
      const results = (data.items ?? []).flatMap((item) => {
        const id = item.id?.videoId;
        const title = item.snippet?.title;
        if (!id || !title) return [];
        return [{
          id,
          title,
          channelTitle: item.snippet?.channelTitle ?? "YouTube",
          thumbnailUrl: item.snippet?.thumbnails?.medium?.url ?? item.snippet?.thumbnails?.default?.url ?? "",
        }];
      });
      setCatalogResults(results);
      if (results.length === 0) setCatalogError("No embeddable results found.");
    } catch {
      setCatalogError("YouTube search failed. Check the API key, enabled API, and quota.");
      setCatalogResults([]);
    } finally {
      setIsSearching(false);
    }
  };

  const selectYouTubeTrack = (track: YouTubeTrack) => {
    cancelPendingPause();
    audioRef.current?.pause();
    setGainImmediately(0);
    stopVisualizer();
    setIsPlaying(false);
    setSelectedVideo(track);
    setIsCatalogOpen(false);
    setCatalogError("");
  };

  const startVisualizer = () => {
    const analyser = analyserRef.current;
    if (!analyser || animationFrameRef.current !== null) return;

    let lastUpdate = 0;
    const update = (time: number) => {
      if (audioRef.current?.paused || !analyserRef.current) {
        stopVisualizer();
        return;
      }

      if (time - lastUpdate >= 33) {
        analyser.getByteFrequencyData(spectrumRef.current);
        const nextBars = Array.from({ length: BAR_COUNT }, (_, index) => {
          const centerOffset = Math.abs(index - (BAR_COUNT - 1) / 2) / ((BAR_COUNT - 1) / 2);
          const frequencyPosition = centerOffset ** 1.8;
          const bin = Math.floor(frequencyPosition * (spectrumRef.current.length - 1));
          const centerEmphasis = 1.3 - frequencyPosition * 0.3;
          return Math.min(1, Math.sqrt(spectrumRef.current[bin] / 255) * centerEmphasis);
        });
        setBars(nextBars);
        const audioContext = audioContextRef.current;
        setVisualizerOpacity(audioContext ? getGainAt(audioContext.currentTime) : 0);
        lastUpdate = time;
      }

      animationFrameRef.current = requestAnimationFrame(update);
    };

    animationFrameRef.current = requestAnimationFrame(update);
  };

  const selectTrack = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    if (!file) return;

    const fileName = file.name.toLowerCase();
    if (!fileName.endsWith(".wav") && !fileName.endsWith(".mp3")) {
      setAudioError("Choose a .wav or .mp3 audio file.");
      return;
    }

    const audio = audioRef.current;
    if (!audio) return;

    setSelectedVideo(null);
    cancelPendingPause();
    audio.pause();
    setGainImmediately(0);
    stopVisualizer();
    if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current);

    const objectUrl = URL.createObjectURL(file);
    objectUrlRef.current = objectUrl;
    audio.src = objectUrl;
    audio.load();
    setTrackName(file.name);
    setDuration(0);
    setCurrentTime(0);
    setAudioError("");
  };

  const playTrack = async () => {
    const audio = audioRef.current;
    if (!audio || !audio.getAttribute("src")) return;

    cancelPendingPause();
    try {
      let audioContext = audioContextRef.current;
      if (!audioContext) {
        audioContext = new AudioContext();
        const analyser = audioContext.createAnalyser();
        analyser.fftSize = 256;
        analyser.smoothingTimeConstant = 0.48;
        const gainNode = audioContext.createGain();
        gainNode.gain.value = 0;
        gainLevelRef.current = 0;
        gainRampRef.current = null;
        const source = audioContext.createMediaElementSource(audio);
        source.connect(analyser);
        analyser.connect(gainNode);
        gainNode.connect(audioContext.destination);
        audioContextRef.current = audioContext;
        analyserRef.current = analyser;
        gainNodeRef.current = gainNode;
        spectrumRef.current = new Uint8Array(analyser.frequencyBinCount);
      }

      if (audioContext.state === "suspended") await audioContext.resume();
      await audio.play();
      fadeGainTo(1);
      setIsPlaying(true);
      setAudioError("");
    } catch {
      setAudioError("Could not play this audio file in your browser.");
    }
  };

  const pauseTrack = () => {
    const audio = audioRef.current;
    if (!audio || audio.paused) return;

    cancelPendingPause();
    const request = pauseRequestRef.current;
    setIsPlaying(false);
    if (!audioContextRef.current || !gainNodeRef.current) {
      audio.pause();
      return;
    }

    fadeGainTo(0);
    pauseTimerRef.current = window.setTimeout(() => {
      if (request === pauseRequestRef.current) audio.pause();
      pauseTimerRef.current = null;
    }, FADE_DURATION_MS);
  };

  const clearTrack = () => {
    setSelectedVideo(null);
    cancelPendingPause();
    audioRef.current?.pause();
    setGainImmediately(0);
    stopVisualizer();
    if (audioRef.current) {
      audioRef.current.removeAttribute("src");
      audioRef.current.load();
    }
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }
    setTrackName("");
    setDuration(0);
    setCurrentTime(0);
    setIsPlaying(false);
    setAudioError("");
  };

  useEffect(() => () => {
    if (animationFrameRef.current !== null) cancelAnimationFrame(animationFrameRef.current);
    if (pauseTimerRef.current !== null) window.clearTimeout(pauseTimerRef.current);
    audioRef.current?.pause();
    if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current);
    if (audioContextRef.current && audioContextRef.current.state !== "closed") {
      void audioContextRef.current.close();
    }
  }, []);

  useEffect(() => {
    const player = playerRef.current;
    if (!player) return;

    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      setIsExpanded(width >= 420 || height >= 230);
      setPosition((current) => current && {
        left: Math.max(0, Math.min(current.left, window.innerWidth - width)),
        top: Math.max(0, Math.min(current.top, window.innerHeight - height)),
      });
    });
    observer.observe(player);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={playerRef}
      id="music-dropdown"
      className={`audio-player-shell${isHome ? "" : " audio-player-shell--below-header"}${isHidden ? " audio-player-shell--hidden" : ""}${selectedVideo ? " audio-player-shell--youtube" : ""}`}
      style={position ? { left: position.left, top: position.top, transform: "none" } : undefined}
    >
      {isHidden ? (
        <button
          type="button"
          className="audio-visualizer-restore"
          onClick={() => setIsHidden(false)}
          aria-label="Open music dropdown"
          aria-expanded={false}
          aria-controls="music-dropdown"
          title="Open music dropdown"
        >
          <Music2 size={15} />
          <span>Music</span>
          <ChevronDown size={14} />
        </button>
      ) : (
        <section className="audio-visualizer" aria-label="Music player and audio visualizer">
          <div
            className="audio-visualizer-heading"
            onPointerDown={startDragging}
            onPointerMove={drag}
            onPointerUp={stopDragging}
            onPointerCancel={stopDragging}
            onLostPointerCapture={stopDragging}
          >
            <div className="audio-visualizer-title">
              <Music2 size={15} />
              <span>LIVE AUDIO</span>
            </div>
            <span className={`audio-visualizer-status${isPlaying || selectedVideo ? " is-playing" : ""}`}>
              {isPlaying ? "PLAYING" : selectedVideo ? "YOUTUBE" : "READY"}
            </span>
            <button
              type="button"
              className="audio-visualizer-hide"
              onClick={() => setIsHidden(true)}
              disabled={Boolean(selectedVideo)}
              aria-label="Close music dropdown"
              aria-expanded
              aria-controls="music-dropdown"
              title={selectedVideo ? "Stop the YouTube player before closing" : "Close music dropdown"}
            >
              <Minus size={15} />
            </button>
          </div>
          {selectedVideo ? (
            <div className="audio-visualizer-service-label">Playback uses the YouTube player</div>
          ) : (
            <div className="audio-visualizer-bars" role="img" aria-label="Audio frequency visualizer">
              {bars.map((level, index) => (
                <span
                  key={index}
                  className="audio-visualizer-bar"
                  style={{ height: `${Math.max(3, level * 42)}px`, opacity: visualizerOpacity }}
                />
              ))}
            </div>
          )}
          <div className="audio-visualizer-track" role="status" aria-live="polite">
            {audioError || selectedVideo?.title || trackName || "Choose an audio file"}
          </div>
          <div className="audio-visualizer-controls">
            {!selectedVideo && (
              <button
                type="button"
                className="audio-visualizer-button audio-visualizer-play"
                onClick={() => {
                  if (isPlaying) {
                    pauseTrack();
                  } else {
                    void playTrack();
                  }
                }}
                disabled={!trackName}
                aria-label={isPlaying ? "Pause background music" : "Play background music"}
              >
                {isPlaying ? <Pause size={13} /> : <Play size={13} />}
                {isPlaying ? "Pause" : "Play"}
              </button>
            )}
            <label className="audio-visualizer-button audio-visualizer-import">
              <Upload size={13} />
              <span>Import</span>
              <input
                type="file"
                accept=".wav,audio/wav,audio/x-wav,.mp3,audio/mpeg"
                onChange={selectTrack}
                aria-label="Choose a WAV or MP3 audio file"
              />
            </label>
            <button
              type="button"
              className="audio-visualizer-button audio-visualizer-catalog"
              onClick={() => setIsCatalogOpen((open) => !open)}
              aria-expanded={isCatalogOpen}
              aria-label={isCatalogOpen ? "Close YouTube music catalog" : "Open YouTube music catalog"}
            >
              <Search size={13} />
              <span>YouTube</span>
            </button>
            <button
              type="button"
              className="audio-visualizer-button audio-visualizer-remove"
              onClick={() => selectedVideo ? setSelectedVideo(null) : clearTrack()}
              disabled={!trackName && !selectedVideo}
              aria-label={selectedVideo ? "Stop YouTube playback" : "Remove background music"}
              title={selectedVideo ? "Stop YouTube playback" : "Remove track"}
            >
              <X size={13} />
            </button>
          </div>
          {isCatalogOpen && (
            <div className="audio-catalog">
              <form className="audio-catalog-search" onSubmit={searchYouTube}>
                <input
                  type="search"
                  value={catalogQuery}
                  onChange={(event) => setCatalogQuery(event.currentTarget.value)}
                  placeholder="Search songs or artists"
                  aria-label="Search YouTube music"
                />
                <button type="submit" className="audio-visualizer-button" disabled={isSearching}>
                  {isSearching ? "Searching…" : "Search"}
                </button>
              </form>
              {!YOUTUBE_API_KEY && (
                <p className="audio-catalog-help">
                  Add a YouTube Data API key in <code>artifacts/eagler-console/.env.local</code> to enable search.
                </p>
              )}
              {catalogError && <p className="audio-catalog-error" role="alert">{catalogError}</p>}
              <div className="audio-catalog-results">
                {catalogResults.map((track) => (
                  <button
                    type="button"
                    className="audio-catalog-result"
                    key={track.id}
                    onClick={() => selectYouTubeTrack(track)}
                  >
                    {track.thumbnailUrl && <img src={track.thumbnailUrl} alt="" loading="lazy" />}
                    <span>
                      <strong>{track.title}</strong>
                      <small>{track.channelTitle}</small>
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
          {selectedVideo && (
            <div className="audio-youtube-player">
              <iframe
                title={`YouTube player: ${selectedVideo.title}`}
                src={`https://www.youtube-nocookie.com/embed/${encodeURIComponent(selectedVideo.id)}?playsinline=1&controls=1&rel=0`}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                referrerPolicy="strict-origin-when-cross-origin"
                allowFullScreen
              />
              <a href={`https://www.youtube.com/watch?v=${encodeURIComponent(selectedVideo.id)}`} target="_blank" rel="noreferrer">
                Watch on YouTube
              </a>
            </div>
          )}
          {isExpanded && (
            !selectedVideo && <div className="audio-visualizer-expanded">
              <div className="audio-visualizer-seek">
                <span>{formatTime(currentTime)}</span>
                <input
                  type="range"
                  min={0}
                  max={duration || 0}
                  step={0.1}
                  value={Math.min(currentTime, duration)}
                  disabled={!duration}
                  onChange={(event) => seekTo(Number(event.currentTarget.value))}
                  aria-label="Seek through the current track"
                />
                <span>{formatTime(duration)}</span>
              </div>
              <div className="audio-visualizer-seek-controls">
                <button type="button" className="audio-visualizer-button" onClick={() => seekTo((audioRef.current?.currentTime ?? 0) - 10)} disabled={!duration} aria-label="Back 10 seconds" title="Back 10 seconds">
                  <Rewind size={13} />
                  <span>-10s</span>
                </button>
                <button type="button" className="audio-visualizer-button" onClick={() => seekTo(0)} disabled={!duration} aria-label="Restart track" title="Restart track">
                  <RotateCcw size={13} />
                  <span>Restart</span>
                </button>
                <button type="button" className="audio-visualizer-button" onClick={() => seekTo((audioRef.current?.currentTime ?? 0) + 10)} disabled={!duration} aria-label="Forward 10 seconds" title="Forward 10 seconds">
                  <span>+10s</span>
                  <FastForward size={13} />
                </button>
              </div>
            </div>
          )}
        </section>
      )}
      <audio
        ref={audioRef}
        src={`${import.meta.env.BASE_URL}Default.mp3`}
        preload="metadata"
        onPlay={() => {
          setIsPlaying(true);
          startVisualizer();
        }}
        onPause={() => {
          setIsPlaying(false);
          stopVisualizer();
        }}
        onEnded={() => {
          setIsPlaying(false);
          setCurrentTime(audioRef.current?.duration ?? 0);
          stopVisualizer();
        }}
        onLoadedMetadata={() => {
          const trackDuration = audioRef.current?.duration;
          if (trackDuration !== undefined && Number.isFinite(trackDuration)) setDuration(trackDuration);
        }}
        onTimeUpdate={() => setCurrentTime(audioRef.current?.currentTime ?? 0)}
        onError={() => setAudioError("This audio file could not be loaded.")}
      />
    </div>
  );
}
