// Split-flap scoreboard. Rank and score are real leaderboard values; the roll is a
// short settle animation on first paint only (skipped for reduced motion).
import { useEffect, useRef, useState } from 'react';

const reduceMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function Tile({ ch, index, animate }) {
  const isDigit = /\d/.test(ch);
  const roll = animate && isDigit && !reduceMotion();
  const [shown, setShown] = useState(roll ? '' : ch);
  const ref = useRef(null);

  useEffect(() => {
    if (!roll) { setShown(ch); return undefined; }
    const steps = 5 + (index % 4);
    let n = 0; let timer;
    const start = setTimeout(() => {
      timer = setInterval(() => {
        n += 1;
        const done = n >= steps;
        setShown(done ? ch : String(Math.floor(Math.random() * 10)));
        ref.current?.animate(
          [{ transform: 'rotateX(-70deg)', opacity: 0.55 }, { transform: 'rotateX(0)', opacity: 1 }],
          { duration: 110, easing: 'ease-out' },
        );
        if (done) clearInterval(timer);
      }, 70);
    }, 80 + index * 45);
    return () => { clearTimeout(start); clearInterval(timer); };
  }, [ch, index, roll]);

  return <b ref={ref} className={`tile${ch === '.' ? ' dot' : ''}`}>{shown}</b>;
}

function Tiles({ text, kind, animate }) {
  return (
    <span className={`tiles ${kind}`} aria-hidden="true">
      {[...text].map((ch, i) => <Tile key={i} ch={ch} index={i} animate={animate} />)}
    </span>
  );
}

export function Scoreboard({ entries, limit, onOpen, animate = true }) {
  const rows = limit ? entries.slice(0, limit) : entries;
  return (
    <ol className="board">
      {rows.map((e) => {
        const reviewed = e.status === 'REVIEWED';
        const score = reviewed ? e.averageScore.toFixed(2) : '';
        return (
          <li key={e.teamId} className={`board-row${reviewed ? '' : ' pending'}${e.rank === 1 ? ' first' : ''}`}>
            <span className="rank">
              {reviewed
                ? <Tiles text={String(e.rank)} kind="rank-tiles" animate={animate} />
                : <span className="tiles rank-tiles"><b className="tile blank">–</b></span>}
              <span className="sr-only">{reviewed ? `Rank ${e.rank}` : 'Not ranked'}</span>
            </span>
            {onOpen
              ? <button className="plate" type="button" onClick={() => onOpen(e.teamId)}>{e.team}</button>
              : <span className="plate">{e.team}</span>}
            <span className="score">
              {reviewed
                ? <><Tiles text={score} kind="score-tiles" animate={animate} /><span className="sr-only">Average score {score}</span></>
                : <span className="waiting">No reviews yet</span>}
            </span>
            <span className="count">{reviewed ? `${e.reviewsCount} review${e.reviewsCount === 1 ? '' : 's'}` : ''}</span>
          </li>
        );
      })}
    </ol>
  );
}

/** Unlit board shown before any score exists. */
export function EmptyBoard({ rows = 3 }) {
  return (
    <ol className="board" aria-hidden="true">
      {Array.from({ length: rows }, (_, i) => (
        <li key={i} className="board-row pending">
          <span className="rank"><span className="tiles rank-tiles"><b className="tile blank">–</b></span></span>
          <span className="plate ghost" />
          <span className="score">
            <span className="tiles score-tiles">
              {['–', '.', '–', '–'].map((c, j) => <b key={j} className={`tile blank${c === '.' ? ' dot' : ''}`}>{c}</b>)}
            </span>
          </span>
          <span className="count" />
        </li>
      ))}
    </ol>
  );
}
