import { motion } from 'framer-motion';
import { useStore } from '../store/useStore';

import pandaImg from '../assets/characters/panda.png';
import owlImg from '../assets/characters/owl.png';
import pigImg from '../assets/characters/pig.png';
import deerImg from '../assets/characters/deer.png';
import greenMonsterImg from '../assets/characters/green_monster.png';
import brownBeastImg from '../assets/characters/brown_beast.png';
import armoredWarriorImg from '../assets/characters/armored_warrior.png';
import fairyImg from '../assets/characters/fairy.png';

import treasureChestImg from '../assets/objects/treasure_chest.png';
import woodenHouseImg from '../assets/objects/wooden_house.png';
import magicTreeImg from '../assets/objects/magic_tree.png';
import mushroomImg from '../assets/objects/mushroom.png';

import forestClearingImg from '../assets/scenes/forest_clearing.png';
import riverCrossingImg from '../assets/scenes/river_crossing.png';
import hiddenCaveImg from '../assets/scenes/hidden_cave.png';
import mountainPathImg from '../assets/scenes/mountain_path.png';

const TEMPLATE_META = {
  'panda-world': {
    description: 'Pandemonium is a heartwarming adventure game suitable for all ages, starring a curious panda exploring a lush wilderness. Players guide the panda through vibrant forests, tranquil rivers, and hidden caves, solving gentle puzzles and meeting friendly woodland creatures. The game emphasizes relaxation, discovery....',
    tags: ['3rd Person', '3D', 'Mobile', 'Combat', 'Adventure'],
  },
  'fox-farm': {
    description: 'Run your own fox farm in this charming simulation game. Raise adorable foxes, tend to crops, and build your dream countryside estate in a relaxing pastoral world.',
    tags: ['3rd Person', '3D', 'Simulation', 'Casual'],
  },
};

const DEFAULT_META = {
  description: 'An exciting game experience with rich environments, engaging gameplay mechanics, and a world full of discovery and adventure.',
  tags: ['3rd Person', '3D', 'Action', 'Adventure'],
};

const SECTIONS = [
  {
    id: 'characters',
    title: 'Characters',
    images: [pandaImg, owlImg, pigImg, deerImg],
  },
  {
    id: 'enemies',
    title: 'Enemies',
    images: [greenMonsterImg, brownBeastImg, armoredWarriorImg, fairyImg],
  },
  {
    id: 'objects',
    title: 'Objects',
    images: [treasureChestImg, woodenHouseImg, magicTreeImg, mushroomImg],
  },
  {
    id: 'scenes',
    title: 'Scenes',
    images: [forestClearingImg, riverCrossingImg, hiddenCaveImg, mountainPathImg],
    isScene: true,
  },
];

const TUNE_CONTROLS = [
  {
    id: 'primary-power',
    name: 'Primary Power',
    value: '10 powers',
    description: 'Kills avg enemy in - 67.2s',
    labelLeft: '67.2s kill',
    thumbPosition: 35,
    vizType: 'bar',
    vizColor: '#6fdc83',
  },
  {
    id: 'spawn-count',
    name: 'Spawn Count',
    value: '12 count',
    description: 'Moderate swarm - 12 enemies',
    thumbPosition: 50,
    vizType: 'dots',
    vizColor: '#6fdc83',
  },
  {
    id: 'toughness',
    name: 'Toughness',
    value: '0.5',
    description: 'Balance - fair fights',
    labelLeft: 'Easy',
    labelRight: 'Hard',
    thumbPosition: 40,
    vizType: 'gradient',
    vizColor: '#6fdc83',
  },
  {
    id: 'progress-speed',
    name: 'Progress Speed',
    value: '1x speed',
    description: 'Steady pace - natural flow',
    labelLeft: 'Normal',
    thumbPosition: 45,
    vizType: 'bars',
    vizColor: '#d03ef4',
  },
  {
    id: 'difficulty-ramp',
    name: 'Difficulty Ramp',
    value: '1.4 x faster',
    description: 'Moderate ramp - steady pressure',
    thumbPosition: 40,
    vizType: 'wave',
    vizColor: '#6fdc83',
  },
  {
    id: 'big-events',
    name: 'Big Events',
    value: '4 rounds',
    description: 'Relentless - boss every 4 waves',
    thumbPosition: 45,
    vizType: 'spikes',
    vizColor: '#ff8181',
  },
];

function PlayIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="#202020">
      <path d="M8 5v14l11-7z" />
    </svg>
  );
}

function AddIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <line x1="12" y1="5" x2="12" y2="19" />
      <line x1="5" y1="12" x2="19" y2="12" />
    </svg>
  );
}

function TuneViz({ type, color }) {
  if (type === 'bar') {
    return (
      <div className="gd-tune-viz">
        <svg viewBox="0 0 100 60" className="gd-tune-viz-svg">
          <rect x="10" y="30" width="80" height="8" rx="4" fill={color} opacity="0.3" />
          <rect x="10" y="30" width="35" height="8" rx="4" fill={color} />
        </svg>
      </div>
    );
  }
  if (type === 'dots') {
    const dots = Array.from({ length: 12 });
    return (
      <div className="gd-tune-viz">
        <div className="gd-tune-dots-grid">
          {dots.map((_, i) => (
            <div key={i} className="gd-tune-dot" style={{ background: i < 8 ? color : 'rgba(32,32,32,0.08)' }} />
          ))}
        </div>
      </div>
    );
  }
  if (type === 'gradient') {
    return (
      <div className="gd-tune-viz">
        <svg viewBox="0 0 100 60" className="gd-tune-viz-svg">
          <defs>
            <linearGradient id="toughGrad" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#6fdc83" />
              <stop offset="58%" stopColor="#f1bf1c" />
              <stop offset="100%" stopColor="#f11c1c" />
            </linearGradient>
          </defs>
          <rect x="10" y="28" width="80" height="8" rx="4" fill="url(#toughGrad)" />
        </svg>
      </div>
    );
  }
  if (type === 'bars') {
    return (
      <div className="gd-tune-viz">
        <div className="gd-tune-bars-row">
          {[4, 3, 4, 4, 0, 0, 0, 0, 0, 0, 0, 0].map((filled, i) => (
            <div key={i} className="gd-tune-bar-dot" style={{ background: filled ? color : 'rgba(32,32,32,0.08)' }} />
          ))}
        </div>
      </div>
    );
  }
  if (type === 'wave') {
    return (
      <div className="gd-tune-viz">
        <svg viewBox="0 0 120 70" className="gd-tune-viz-svg">
          <path
            d="M10 55 Q30 10, 50 35 T90 20 T110 45"
            stroke={color}
            strokeWidth="3"
            fill="none"
            opacity="0.6"
          />
          <path
            d="M10 55 Q30 10, 50 35 T90 20 T110 45 V70 H10 Z"
            fill={color}
            opacity="0.08"
          />
        </svg>
      </div>
    );
  }
  if (type === 'spikes') {
    const bars = [
      { h: 65, c: '#e5e5e5' }, { h: 45, c: '#e5e5e5' }, { h: 104, c: color },
      { h: 52, c: '#e5e5e5' }, { h: 74, c: '#e5e5e5' }, { h: 77, c: '#e5e5e5' },
      { h: 107, c: color }, { h: 65, c: '#e5e5e5' }, { h: 58, c: '#e5e5e5' },
      { h: 70, c: '#e5e5e5' }, { h: 107, c: color }, { h: 70, c: '#e5e5e5' },
      { h: 52, c: '#e5e5e5' }, { h: 45, c: '#e5e5e5' }, { h: 107, c: color },
      { h: 45, c: '#e5e5e5' },
    ];
    return (
      <div className="gd-tune-viz">
        <div className="gd-tune-spikes">
          {bars.map((b, i) => (
            <div key={i} className="gd-tune-spike" style={{ height: `${(b.h / 110) * 100}%`, background: b.c }} />
          ))}
        </div>
      </div>
    );
  }
  return null;
}

function TuneCard({ control, index }) {
  return (
    <motion.div
      className="gd-tune-card"
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{
        duration: 0.45,
        ease: [0.16, 1, 0.3, 1],
        delay: 0.5 + index * 0.06,
      }}
    >
      <div className="gd-tune-card-left">
        <TuneViz type={control.vizType} color={control.vizColor} />
        {control.labelLeft && (
          <div className="gd-tune-viz-labels">
            <span>{control.labelLeft}</span>
            {control.labelRight && <span>{control.labelRight}</span>}
          </div>
        )}
      </div>
      <div className="gd-tune-card-right">
        <div className="gd-tune-name-row">
          <span className="gd-tune-name">{control.name}</span>
          <span className="gd-tune-value">{control.value}</span>
        </div>
        <div className="gd-tune-slider">
          <div className="gd-tune-track" />
          <div className="gd-tune-thumb" style={{ left: `${control.thumbPosition}%` }} />
        </div>
        <p className="gd-tune-description">{control.description}</p>
      </div>
    </motion.div>
  );
}

function SectionCard({ section, index }) {
  const hasImages = section.images && section.images.length > 0;
  const tileCount = hasImages ? section.images.length : 4;

  return (
    <motion.div
      className="gd-section-card"
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{
        duration: 0.5,
        ease: [0.16, 1, 0.3, 1],
        delay: 0.3 + index * 0.08,
      }}
    >
      <div className="gd-section-header">
        <h3 className="gd-section-title">{section.title}</h3>
        <button className="gd-section-add-btn" title={`Add ${section.title.toLowerCase()}`}>
          <AddIcon />
        </button>
      </div>
      <div className="gd-section-tiles">
        {Array.from({ length: tileCount }).map((_, i) => (
          <div key={i} className={`gd-tile ${section.isScene ? 'gd-tile-scene' : ''}`}>
            {hasImages && section.images[i] ? (
              <img
                src={section.images[i]}
                alt=""
                className={section.isScene ? 'gd-tile-scene-img' : 'gd-tile-character'}
              />
            ) : (
              <div className="gd-tile-shape" />
            )}
          </div>
        ))}
      </div>
    </motion.div>
  );
}

export function GameDetailView() {
  const activeTemplate = useStore((s) => s.activeTemplate);
  const heroMorphActive = useStore((s) => !!s.heroMorphRect);
  if (!activeTemplate) return null;

  const meta = TEMPLATE_META[activeTemplate.id] || DEFAULT_META;

  return (
    <motion.div
      className="gd-content"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.5, delay: 0.15 }}
    >
      <div className="gd-content-scroll">
        {/* Hero cover */}
        <div className="gd-hero">
          {activeTemplate.video ? (
            <video
              src={activeTemplate.video}
              className="gd-hero-image"
              autoPlay
              loop
              muted
              playsInline
              style={heroMorphActive ? { opacity: 0 } : undefined}
            />
          ) : (
            <img
              src={activeTemplate.gif || activeTemplate.image}
              alt={activeTemplate.label}
              className="gd-hero-image"
              style={heroMorphActive ? { opacity: 0 } : undefined}
            />
          )}
          <motion.div
            className="gd-hero-overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: heroMorphActive ? 0 : 1 }}
            transition={{ duration: 0.4 }}
          >
            <div className="gd-hero-text">
              <h1 className="gd-hero-title">{activeTemplate.label}</h1>
              <p className="gd-hero-description">{meta.description}</p>
              <div className="gd-hero-tags">
                {meta.tags.map((tag) => (
                  <span key={tag} className="gd-tag">{tag}</span>
                ))}
              </div>
            </div>
            <button
              className="gd-play-btn"
              title="Play"
              onClick={() => useStore.getState().setAppView('editor')}
            >
              <PlayIcon />
            </button>
          </motion.div>
        </div>

        {/* Explore heading */}
        <motion.h2
          className="gd-explore-heading"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.25 }}
        >
          Explore your game
        </motion.h2>

        {/* Section cards grid */}
        <div className="gd-sections-grid">
          {SECTIONS.map((section, i) => (
            <SectionCard key={section.id} section={section} index={i} />
          ))}
        </div>

        {/* Quick Tune section */}
        <motion.div
          className="gd-quicktune"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.45 }}
        >
          <h3 className="gd-quicktune-title">Quick Tune</h3>
          <div className="gd-quicktune-grid">
            {TUNE_CONTROLS.map((control, i) => (
              <TuneCard key={control.id} control={control} index={i} />
            ))}
          </div>
        </motion.div>
      </div>
    </motion.div>
  );
}
