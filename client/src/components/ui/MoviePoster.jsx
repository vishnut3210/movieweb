import React, { useEffect, useMemo, useState } from 'react';
import { createPosterDataUrl } from '../../utils/posterGenerator';

const posterCache = new Map();

export function MoviePoster({ movie, className = '', style = {} }) {
  const [fontReady, setFontReady] = useState(() =>
    typeof document !== 'undefined' && document.fonts?.status === 'loaded'
  );

  useEffect(() => {
    if (fontReady || typeof document === 'undefined' || !document.fonts?.ready) return undefined;
    let active = true;
    document.fonts.ready.then(() => {
      if (active) {
        posterCache.clear();
        setFontReady(true);
      }
    });
    return () => {
      active = false;
    };
  }, [fontReady]);

  const src = useMemo(() => {
    if (movie?.posterUrl) return movie.posterUrl;
    const key = `${movie?.slug || movie?._id || movie?.title}-${movie?.titleTelugu || ''}-${movie?.motif || 'eclipse'}-${fontReady ? 'f' : 'd'}`;
    if (posterCache.has(key)) return posterCache.get(key);

    const words = String(movie?.title || 'IMOVIES').toUpperCase().split(' ');
    const split = words.length > 1 ? Math.ceil(words.length / 2) : 1;
    const dataUrl = createPosterDataUrl({
      title: words.slice(0, split).join(' '),
      subtitle: words.length > 1 ? words.slice(split).join(' ') : '',
      titleTelugu: movie?.titleTelugu || '',
      language: (movie?.language || 'TELUGU').toUpperCase(),
      tagline: (movie?.tagline || 'NOW PLAYING IN CINEMAS').toUpperCase(),
      genre: (movie?.genre?.[0] || 'CINEMA').toUpperCase(),
      rating: movie?.rating ? Number(movie.rating).toFixed(1) : '8.5',
      accent: movie?.accentColor || '#FF2A1A',
      gold: '#FFB347',
      bgTop: '#2B0410',
      bgBottom: '#0B0508',
      motif: movie?.motif || 'eclipse',
    });
    posterCache.set(key, dataUrl);
    return dataUrl;
  }, [movie, fontReady]);

  return (
    <img
      src={src}
      alt={movie?.title || 'Movie poster'}
      className={className}
      style={{ objectFit: 'cover', display: 'block', ...style }}
      loading="lazy"
    />
  );
}
