import { useRef, useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { useStore } from '../store/useStore';

import imgFoxFarm from '../assets/templates/pill-fox-farm.png';
import imgAnimeRunner from '../assets/templates/pill-anime-runner.png';
import imgPandaWorld from '../assets/templates/pill-panda-world.png';
import imgMechBattle from '../assets/templates/pill-mech-battle.png';
import imgCreature from '../assets/templates/pill-creature.png';
import imgAstroBot from '../assets/templates/pill-astro-bot.png';
import imgSpaceWar from '../assets/templates/pill-space-war.png';
import imgBearWorld from '../assets/templates/pill-bear-world.png';
import imgCyberPunk from '../assets/templates/pill-cyber-punk.png';

const BASE = import.meta.env.BASE_URL;
const TEMPLATES = [
  { id: 'fox-farm', label: 'Fox Farm', image: imgFoxFarm, gif: `${BASE}videos/fox-garden.webp`, tags: ['3D', 'Adventure'] },
  { id: 'anime-runner', label: 'Anime Runner', image: imgAnimeRunner, gif: `${BASE}videos/anime_runner.webp`, tags: ['3D', 'Platformer'] },
  { id: 'panda-world', label: 'Panda World', image: imgPandaWorld, gif: `${BASE}videos/panda.webp`, tags: ['3D', 'Adventure'] },
  { id: 'mech-battle', label: 'Mech Battle', image: imgMechBattle, gif: `${BASE}videos/superstrike.webp`, tags: ['3D', 'Combat'] },
  { id: 'creature', label: 'Creature World', image: imgCreature, gif: `${BASE}videos/creature_world.webp`, tags: ['3D', 'Creative'] },
  { id: 'astro-bot', label: 'Astro Bot', image: imgAstroBot, gif: `${BASE}videos/robotvacuum.webp`, tags: ['3D', 'Action'] },
  { id: 'space-war', label: 'Space War', image: imgSpaceWar, gif: `${BASE}videos/spacewar.webp`, tags: ['3D', 'Action'] },
  { id: 'bear-world', label: 'Bear World', image: imgBearWorld, gif: `${BASE}videos/bluebear.webp`, tags: ['3D', 'Adventure'] },
  { id: 'cyber-punk', label: 'Cyber Punk', image: imgCyberPunk, gif: `${BASE}videos/vampiresurvival.webp`, tags: ['3D', 'Shooter'] },
];

const ROW_1 = TEMPLATES.slice(0, 5);
const ROW_2 = TEMPLATES.slice(5);

const HOVER_BOOSTS = [0.025, 0.0018, 0.0008, 0.0003];
const SPRING_STIFFNESS = [0.1, 0.06, 0.035, 0.02];
const SPRING_DAMPING = [0.82, 0.88, 0.88, 0.88];

function ScrollingRow({ items, direction, startIndex, onClick, clickedKey }) {
  const trackRef = useRef(null);
  const hoveredIdx = useRef(-1);
  const springs = useRef([]);
  const frozen = !!clickedKey;

  useEffect(() => {
    if (frozen) return;
    const track = trackRef.current;
    if (!track) return;
    let rafId;
    const update = () => {
      const wrappers = track.querySelectorAll('.pill-scale-wrapper');
      const vw = window.innerWidth;
      const center = vw / 2;
      const hIdx = hoveredIdx.current;

      wrappers.forEach((el, idx) => {
        const rect = el.getBoundingClientRect();
        const pillCenter = rect.left + rect.width / 2;
        const dist = Math.abs(pillCenter - center);
        const edgeRatio = Math.min(dist / center, 1);
        const edgeScale = 1 - 0.2 * edgeRatio;

        if (!springs.current[idx]) {
          springs.current[idx] = { current: edgeScale, velocity: 0 };
        }

        let hoverBoost = 0;
        let stiffness = SPRING_STIFFNESS[0];
        let damping = SPRING_DAMPING[0];
        if (hIdx >= 0) {
          const d = Math.abs(idx - hIdx);
          if (d < HOVER_BOOSTS.length) {
            hoverBoost = HOVER_BOOSTS[d];
            stiffness = SPRING_STIFFNESS[d];
            damping = SPRING_DAMPING[d];
          }
        }

        const target = edgeScale + hoverBoost;
        const s = springs.current[idx];
        const force = (target - s.current) * stiffness;
        s.velocity = (s.velocity + force) * damping;
        s.current += s.velocity;

        el.style.transform = `scale(${s.current})`;
      });
      rafId = requestAnimationFrame(update);
    };
    rafId = requestAnimationFrame(update);
    return () => cancelAnimationFrame(rafId);
  }, [frozen]);

  const doubled = [...items, ...items];
  return (
    <div className="template-row">
      <div
        ref={trackRef}
        className={`template-row-track ${direction === 'right' ? 'scroll-right' : 'scroll-left'} ${frozen ? 'scroll-frozen' : ''}`}
      >
        {doubled.map((t, i) => {
          const instanceKey = `${t.id}-${i}`;
          return (
            <div
              className="pill-scale-wrapper"
              key={instanceKey}
              onMouseEnter={() => { hoveredIdx.current = i; }}
              onMouseLeave={() => { hoveredIdx.current = -1; }}
            >
              <TemplatePill
                template={t}
                index={startIndex + (i % items.length)}
                onClick={onClick}
                instanceKey={instanceKey}
              />
            </div>
          );
        })}
      </div>
    </div>
  );
}

const pillVariants = {
  visible: (i) => ({
    opacity: 1,
    transition: {
      delay: 0.16 * i,
      duration: 1.6,
      ease: 'easeOut',
    },
  }),
  exit: (i) => ({
    opacity: 0,
    transition: {
      delay: 0.02 * i,
      duration: 0.35,
      ease: [0.55, 0, 1, 0.45],
    },
  }),
};

const headlineVariants = {
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.6, ease: [0.22, 1, 0.36, 1] },
  },
  exit: {
    opacity: 0,
    y: -20,
    transition: { duration: 0.3, ease: [0.55, 0, 1, 0.45] },
  },
};

function TemplatePill({ template, index, onClick, instanceKey }) {
  const [gifFailed, setGifFailed] = useState(false);
  const displaySrc = (template.gif && !gifFailed) ? template.gif : template.image;

  return (
    <motion.button
      className="template-pill"
      custom={index}
      variants={pillVariants}
      initial={{ opacity: 0 }}
      animate="visible"
      exit="exit"
      onClick={(e) => onClick(template, instanceKey, e)}
      whileTap={{ scale: 0.98 }}
      style={{ transform: 'rotate(0.1deg)' }}
    >
      <img
        src={template.image}
        alt=""
        className="template-pill-glow"
        draggable={false}
        aria-hidden="true"
      />
      <div className="template-pill-content">
        <img
          src={displaySrc}
          alt={template.label}
          className="template-pill-image"
          draggable={false}
          onError={() => setGifFailed(true)}
        />
      </div>
    </motion.button>
  );
}

export function LandingView() {
  const setAppView = useStore((s) => s.setAppView);
  const setActiveProjectName = useStore((s) => s.setActiveProjectName);
  const setActiveTemplate = useStore((s) => s.setActiveTemplate);
  const [clickedKey, setClickedKey] = useState(null);

  const handleTemplateClick = (template, instanceKey, event) => {
    const imgEl = event.currentTarget.querySelector('.template-pill-content');
    if (imgEl) {
      const r = imgEl.getBoundingClientRect();
      useStore.getState().setHeroMorphRect({
        top: r.top, left: r.left, width: r.width, height: r.height,
      });
    }
    setClickedKey(instanceKey);
    setActiveProjectName(template.label);
    setActiveTemplate(template);
    setAppView('gameDetail');
  };

  return (
    <motion.div
      className="landing-view"
      exit={{ opacity: 0 }}
      transition={{ duration: 0.4 }}
    >
      <motion.h1
        className="landing-headline"
        variants={headlineVariants}
        initial={{ opacity: 0, y: 20 }}
        animate="visible"
        exit="exit"
      >
        Bring your imagination to life
      </motion.h1>

      <div className="landing-templates">
        <ScrollingRow items={ROW_1} direction="right" startIndex={0} onClick={handleTemplateClick} clickedKey={clickedKey} />
        <ScrollingRow items={ROW_2} direction="left" startIndex={ROW_1.length} onClick={handleTemplateClick} clickedKey={clickedKey} />
      </div>
    </motion.div>
  );
}
