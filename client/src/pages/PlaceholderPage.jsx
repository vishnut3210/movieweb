import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Film } from 'lucide-react';

export function PlaceholderPage({ title, stageNote }) {
  return (
    <main className="page-shell">
      <div className="page-shell-inner">
        <div className="glass-panel" style={{ maxWidth: 640, margin: '64px auto', textAlign: 'center' }}>
          <span className="story-eyebrow">
            <Film size={13} />
            IMovies Preview
          </span>
          <h1
            className="font-display"
            style={{ fontSize: 'clamp(1.6rem, 3.5vw, 2.4rem)', marginBottom: 14, letterSpacing: '0.08em' }}
          >
            {title}
          </h1>
          <p style={{ color: 'var(--text-secondary)', lineHeight: 1.65, marginBottom: 28 }}>
            {stageNote}
          </p>
          <Link to="/" className="btn-primary">
            <ArrowLeft size={16} />
            Back to 3D Experience
          </Link>
        </div>
      </div>
    </main>
  );
}
