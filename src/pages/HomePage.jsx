import { useEffect, useRef, useState } from 'react';
import { Pause, Play } from 'lucide-react';
import { Navbar } from '../components/layout/Navbar';
import { Footer } from '../components/layout/Footer';
import { HeroSection } from '../components/home/HeroSection';
import { CustomerJourneySection } from '../components/home/CustomerJourneySection';

export function HomePage() {
  const bgVideoRef = useRef(null);
  const [isPlaying, setIsPlaying] = useState(true);
  const [playbackBlocked, setPlaybackBlocked] = useState(false);

  useEffect(() => {
    const el = bgVideoRef.current;
    if (!el) return undefined;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    el.muted = true;
    el.defaultMuted = true;
    el.playsInline = true;

    if (prefersReducedMotion) {
      el.pause();
      setIsPlaying(false);
      return undefined;
    }

    const attemptPlay = () => {
      const playPromise = el.play();
      if (playPromise && typeof playPromise.then === 'function') {
        playPromise
          .then(() => {
            setIsPlaying(true);
            setPlaybackBlocked(false);
          })
          .catch(() => {
            setIsPlaying(false);
            setPlaybackBlocked(true);
          });
      }
    };

    if (el.readyState >= 2) {
      attemptPlay();
    } else {
      el.addEventListener('canplay', attemptPlay, { once: true });
    }

    return () => {
      el.removeEventListener('canplay', attemptPlay);
    };
  }, []);

  const handleToggleBgVideo = () => {
    const el = bgVideoRef.current;
    if (!el) return;
    if (el.paused) {
      el.muted = true;
      el.play()
        .then(() => {
          setIsPlaying(true);
          setPlaybackBlocked(false);
        })
        .catch(() => {
          setIsPlaying(false);
          setPlaybackBlocked(true);
        });
    } else {
      el.pause();
      setIsPlaying(false);
    }
  };

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      <Navbar />
      <main style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
        <HeroSection />
      </main>

      {/* Shared continuous background video spanning Customer Journey and Footer */}
      <div className="gs-lower-video-stage">
        <video
          ref={bgVideoRef}
          className="gs-lower-video-bg"
          poster="/media/customer-journey.jpg"
          autoPlay
          muted
          loop
          playsInline
          preload="auto"
          aria-hidden="true"
          tabIndex={-1}
          onError={() => {
            setIsPlaying(false);
            setPlaybackBlocked(true);
          }}
        >
          <source src="/media/brand-bg.mp4" type="video/mp4" />
        </video>
        <div className="gs-lower-video-overlay" aria-hidden="true" />
        <button
          type="button"
          className="gs-lower-video-toggle"
          onClick={handleToggleBgVideo}
          aria-label={isPlaying ? 'Pause background video' : 'Play background video'}
          title={
            playbackBlocked
              ? 'Click to play background video'
              : isPlaying
              ? 'Pause background video'
              : 'Play background video'
          }
        >
          {isPlaying ? <Pause size={14} aria-hidden="true" /> : <Play size={14} aria-hidden="true" />}
          <span>{isPlaying ? 'Pause Video' : 'Play Video'}</span>
        </button>
        <div className="gs-lower-video-content">
          <CustomerJourneySection />
          <Footer />
        </div>
      </div>
    </div>
  );
}
