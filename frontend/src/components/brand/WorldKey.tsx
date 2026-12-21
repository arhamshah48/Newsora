"use client";

import { useState } from "react";
import clsx from "clsx";

/*
 * The landing page's feature key: a dotted world map with four numbered pins. Hovering, tapping or focusing a pin
 * grows it and opens a note that explains the feature. The dots come from Natural Earth's public-domain land outlines
 * (110m), sampled every 2.4 degrees on an equirectangular grid: one row per latitude band, base-36 column numbers.
 */
const DOTS = "n,o,s,z,10,11,14,15,16,17,18,19,1a,1b,1c,1d,1e,1f,1g,1h,1i,1j,1k,1l,1m,1n,1o,1p,24,25,27|m,n,p,s,t,w,z,10,1a,1b,1c,1d,1e,1f,1g,1h,1i,1j,1k,1l,1m,1n,1o,1p,2n,2o,30,31,32,33,34,35,36,37,38,39,3k,3l,3m|j,k,l,m,q,s,t,u,v,x,z,10,11,12,1b,1c,1d,1e,1f,1g,1h,1i,1j,1k,1l,1m,1n,1o,2l,2w,2x,2y,2z,30,31,32,33,34,35,36,37,38,39,3a,3b,3e,3f|4,5,6,l,m,n,o,p,q,u,v,x,y,z,10,11,12,13,14,1d,1e,1f,1g,1h,1i,1j,1k,1l,1m,1n,1o,29,2a,2l,2q,2r,2s,2t,2u,2v,2w,2x,2y,2z,30,31,32,33,34,35,36,37,38,39,3a,3b,3c,3d,3e,3f,3g,3h,3i,3j,3k,3l,3m,3n,3o,3p,3q,3r,3s|1,2,3,4,5,6,7,8,9,a,b,c,d,e,f,g,h,i,j,k,l,m,p,q,t,v,w,x,z,10,14,15,1c,1d,1e,1f,1g,1h,1i,1j,1k,1l,1m,25,26,27,28,29,2a,2b,2c,2d,2e,2k,2m,2o,2p,2q,2r,2s,2u,2v,2w,2x,2y,2z,30,31,32,33,34,35,36,37,38,39,3a,3b,3c,3d,3e,3f,3g,3h,3i,3j,3k,3l,3m,3n,3o,3p,3q,3r,3s,3t,3u,3v,3w,3x,3y,3z,40,41|1,2,3,4,5,6,7,8,9,a,b,c,d,e,f,g,h,i,j,k,l,m,n,o,p,q,r,s,t,u,v,w,x,y,14,15,17,1c,1d,1e,1f,1g,1h,1i,1p,1q,1r,24,25,26,27,28,29,2a,2b,2c,2g,2h,2i,2j,2k,2l,2m,2n,2o,2p,2q,2r,2s,2t,2u,2v,2w,2x,2y,2z,30,31,32,33,34,35,36,37,38,39,3a,3b,3c,3d,3e,3f,3g,3h,3i,3j,3k,3l,3m,3n,3o,3p,3q,3r,3s,3t,3u,3v,3w,3x,3y,3z,40,41,42,43,44,45|3,4,5,6,7,8,9,a,b,c,d,e,f,g,h,i,j,k,l,m,n,o,p,q,r,s,t,u,v,w,10,15,16,1d,1e,1f,1g,1q,22,23,24,25,26,28,29,2a,2b,2c,2d,2e,2f,2g,2h,2i,2j,2k,2l,2m,2n,2o,2p,2q,2r,2s,2t,2u,2v,2w,2x,2y,2z,30,31,32,33,34,35,36,37,38,39,3a,3b,3c,3d,3e,3f,3g,3h,3i,3j,3k,3l,3m,3n,3o,3p,3q,3r,3s,3t,3u,3v,3w,3x,3y,3z,40,45|2,3,4,5,6,7,8,9,a,b,c,d,e,f,g,h,i,j,k,l,m,n,o,p,q,r,s,t,u,12,13,14,1e,1f,1g,21,22,23,24,25,27,28,29,2a,2b,2c,2d,2e,2f,2g,2h,2i,2j,2k,2l,2m,2n,2o,2p,2q,2r,2s,2t,2u,2v,2w,2x,2y,2z,30,31,32,33,34,35,36,37,38,39,3a,3b,3c,3d,3e,3f,3g,3h,3i,3j,3k,3l,3m,3n,3o,3p,3q,3r,3t,3v,3w,3x|4,5,6,d,e,f,g,h,i,j,k,l,m,n,o,p,q,r,s,t,u,v,12,13,14,15,17,21,23,24,25,28,29,2a,2b,2c,2d,2e,2f,2g,2h,2i,2j,2k,2l,2m,2n,2o,2p,2q,2r,2s,2t,2u,2v,2w,2x,2y,2z,30,31,32,33,34,35,36,37,38,39,3a,3b,3c,3d,3e,3f,3g,3h,3i,3j,3k,3l,3t|4,f,g,h,i,j,k,l,m,n,o,p,q,r,s,t,u,v,w,x,13,14,15,16,17,18,1w,22,24,27,28,29,2a,2b,2c,2d,2e,2f,2g,2h,2i,2j,2k,2l,2m,2n,2o,2p,2q,2r,2s,2t,2u,2v,2w,2x,2y,2z,30,31,32,33,34,35,36,37,38,39,3a,3b,3c,3d,3e,3f,3g,3h,3i,3j,3r,3s,3t|f,g,h,i,j,k,l,m,n,o,p,q,r,s,t,u,v,w,x,y,z,12,13,14,15,16,17,18,19,1a,1v,1x,22,23,25,26,27,28,29,2a,2b,2c,2d,2e,2f,2g,2h,2i,2j,2k,2l,2m,2n,2o,2p,2q,2r,2s,2t,2u,2v,2w,2x,2y,2z,30,31,32,33,34,35,36,37,38,39,3a,3b,3c,3d,3e,3f,3g,3h,3i,3j,3k,3r,3s|h,i,j,k,l,m,n,o,p,q,r,s,t,u,v,w,x,y,z,10,12,13,14,15,16,17,18,19,1a,1w,1x,1y,20,21,22,23,24,25,26,27,28,29,2a,2b,2c,2d,2e,2f,2g,2h,2i,2j,2k,2l,2m,2n,2o,2p,2q,2r,2s,2t,2u,2v,2w,2x,2y,2z,30,31,32,33,34,35,36,37,38,39,3a,3b,3c,3d,3e,3f,3g,3h,3i,3j,3k|i,j,k,l,m,n,o,p,q,r,s,t,u,v,w,x,y,z,10,11,12,13,14,15,18,1a,1b,1y,1z,20,21,22,23,24,25,26,27,28,29,2a,2b,2c,2d,2e,2f,2g,2h,2i,2j,2k,2l,2m,2n,2o,2p,2q,2r,2s,2t,2u,2v,2w,2x,2y,2z,30,31,32,33,34,35,36,37,38,39,3a,3b,3c,3d,3e,3f,3g,3h,3i,3j,3k,3m|j,k,l,m,n,o,p,q,r,s,t,u,v,w,x,y,z,10,11,12,13,14,15,16,17,1y,1z,20,21,22,23,24,25,26,27,28,29,2a,2b,2c,2d,2e,2f,2g,2h,2i,2j,2l,2m,2n,2o,2p,2q,2r,2s,2t,2u,2v,2w,2x,2y,2z,30,31,32,33,34,35,36,37,38,39,3a,3b,3c,3d,3e,3f,3g,3h,3i,3j|j,k,l,m,n,o,p,q,r,s,t,u,v,w,x,y,z,10,11,12,13,14,15,17,1y,1z,20,21,22,23,25,26,27,28,29,2e,2f,2g,2h,2j,2k,2l,2m,2n,2o,2p,2q,2r,2s,2t,2u,2v,2w,2x,2y,2z,30,31,32,33,34,35,36,37,38,39,3a,3b,3c,3d,3e,3f,3g,3h,3i,3l|j,k,l,m,n,o,p,q,r,s,t,u,v,w,x,y,z,10,11,12,13,14,1v,1w,1x,1y,1z,23,24,26,27,28,29,2c,2g,2h,2i,2k,2l,2m,2n,2o,2p,2q,2r,2s,2t,2u,2v,2w,2x,2y,2z,30,31,32,33,34,35,36,37,38,39,3a,3b,3c,3d,3e,3f,3g|j,k,l,m,n,o,p,q,r,s,t,u,v,w,x,y,z,10,11,12,13,1v,1w,1x,22,25,27,29,2a,2b,2c,2d,2e,2f,2g,2h,2i,2l,2m,2n,2o,2p,2q,2r,2s,2t,2u,2v,2w,2x,2y,2z,30,31,32,33,34,35,36,37,38,39,3a,3b,3d,3f,3l|k,l,m,n,o,p,q,r,s,t,u,v,w,x,y,z,10,11,12,1v,1w,1x,22,24,27,2a,2b,2c,2d,2e,2f,2g,2h,2i,2l,2m,2n,2o,2p,2q,2r,2s,2t,2u,2v,2w,2x,2y,2z,30,31,32,33,34,35,36,37,38,39,3a,3b,3c,3d,3f,3j,3k|k,l,m,n,o,p,q,r,s,t,u,v,w,x,y,z,10,11,12,1w,1x,1y,1z,20,21,22,2d,2e,2f,2g,2h,2i,2j,2k,2l,2m,2n,2o,2p,2q,2r,2s,2t,2u,2v,2w,2x,2y,2z,30,31,32,33,34,35,36,37,38,39,3a,3b,3f,3h,3i,3j,3k|m,n,o,p,q,r,s,t,u,v,w,x,y,z,10,1v,1w,1x,1y,1z,20,21,22,23,24,27,2d,2e,2f,2g,2h,2i,2j,2k,2l,2m,2n,2o,2p,2q,2r,2s,2t,2u,2v,2w,2x,2y,2z,30,31,32,33,34,35,36,37,38,39,3a,3b,3c|m,o,p,q,r,s,t,u,v,w,10,1v,1w,1x,1y,1z,20,21,22,23,24,25,26,27,28,29,2a,2b,2c,2d,2e,2f,2g,2h,2i,2j,2k,2l,2m,2n,2o,2p,2q,2r,2s,2t,2u,2v,2w,2x,2y,2z,30,31,32,33,34,35,36,37,38,39,3a,3b,3c|n,o,p,q,r,s,t,10,1t,1u,1v,1w,1x,1y,1z,20,21,22,23,24,25,26,27,28,29,2a,2b,2d,2e,2f,2g,2h,2i,2k,2l,2m,2n,2o,2p,2q,2r,2s,2t,2u,2v,2w,2x,2y,2z,30,31,32,33,34,35,36,37,38,39,3a,3b,3c|p,q,r,s,t,1s,1t,1u,1v,1w,1x,1y,1z,20,21,22,23,24,25,26,27,28,29,2a,2b,2c,2e,2f,2g,2h,2i,2j,2l,2o,2q,2r,2s,2t,2u,2v,2w,2x,2y,2z,30,31,32,33,34,35,36,37,38,39,3a,3b|q,r,s,t,10,1s,1t,1u,1v,1w,1x,1y,1z,20,21,22,23,24,25,26,27,28,29,2a,2b,2c,2f,2g,2h,2i,2j,2k,2l,2m,2r,2s,2t,2u,2v,2w,2x,2y,2z,30,31,32,33,34,35,36,37,38,39,3a|q,r,s,t,x,12,13,1s,1t,1u,1v,1w,1x,1y,1z,20,21,22,23,24,25,26,27,28,29,2a,2b,2c,2d,2f,2g,2h,2i,2j,2k,2l,2m,2t,2u,2v,2w,2x,2y,31,32,33,34,35,36,38|s,t,u,v,w,x,12,1s,1t,1u,1v,1w,1x,1y,1z,20,21,22,23,24,25,26,27,28,29,2a,2b,2c,2d,2e,2g,2h,2i,2j,2k,2l,2t,2u,2v,2w,32,33,34,35,36|w,x,y,1s,1t,1u,1v,1w,1x,1y,1z,20,21,22,23,24,25,26,27,28,29,2a,2b,2c,2d,2e,2g,2h,2i,2j,2t,2u,2v,33,34,35,36,37,3c|y,z,1r,1s,1t,1u,1v,1w,1x,1y,1z,20,21,22,23,24,25,26,27,28,29,2a,2b,2c,2d,2e,2f,2u,2v,35,36,37|z,13,14,15,1s,1t,1u,1v,1w,1x,1y,1z,20,21,22,23,24,25,26,27,28,29,2a,2b,2c,2d,2e,2f,2g,2i,2j,2u,2v,36,3d,3e|10,12,13,14,15,16,17,18,19,1t,1u,1v,1w,1x,1y,1z,20,21,22,23,24,25,26,27,28,29,2a,2b,2c,2d,2e,2f,2g,2h,2i,33,3e|12,13,14,15,16,17,18,19,1a,1b,1u,1v,1w,1x,1y,20,21,22,23,24,25,26,27,28,29,2a,2b,2c,2d,2e,2f,2g,2h,2i,34,3b,3e|12,13,14,15,16,17,18,19,1a,1b,1c,22,23,24,25,26,27,28,29,2a,2b,2c,2d,2e,2f,2g,2h,33,35,3a|12,13,14,15,16,17,18,19,1a,1b,1c,1d,22,23,24,25,26,27,28,29,2a,2b,2c,2d,2e,2f,2g,34,38,39,3a,3b,3e|11,12,13,14,15,16,17,18,19,1a,1b,1c,1d,1e,22,23,24,25,26,27,28,29,2a,2b,2c,2d,2e,2f,34,35,38,39,3a,3c,3d,3h|11,12,13,14,15,16,17,18,19,1a,1b,1c,1d,1e,1f,1g,1h,23,24,25,26,27,28,29,2a,2b,2c,2d,2e,35,36,3a,3c,3i,3j,3k,3l|11,12,13,14,15,16,17,18,19,1a,1b,1c,1d,1e,1f,1g,1h,1i,1j,24,25,26,27,28,29,2a,2b,2c,2d,2e,3i,3k,3l,3m,3n|12,13,14,15,16,17,18,19,1a,1b,1c,1d,1e,1f,1g,1h,1i,1j,24,25,26,27,28,29,2a,2b,2c,2d,2e,3a,3d,3f,3l,3n,3t|12,13,14,15,16,17,18,19,1a,1b,1c,1d,1e,1f,1g,1h,1i,24,25,26,27,28,29,2a,2b,2c,2d,2e|13,14,15,16,17,18,19,1a,1b,1c,1d,1e,1f,1g,1h,24,25,26,27,28,29,2a,2b,2c,2d,2e,3h,3i|13,14,15,16,17,18,19,1a,1b,1c,1d,1e,1f,1g,1h,23,24,25,26,27,28,29,2a,2b,2c,2d,2e,2i,3e,3f,3g,3h,3i,3l,3m|15,16,17,18,19,1a,1b,1c,1d,1e,1f,1g,1h,23,24,25,26,27,28,29,2a,2b,2c,2d,2h,2i,3d,3e,3f,3g,3h,3i,3j,3k,3l,3m,40|15,16,17,18,19,1a,1b,1c,1d,1e,1f,1g,1h,24,25,26,27,28,29,2a,2b,2c,2h,2i,3c,3d,3e,3f,3g,3h,3i,3j,3k,3l,3m,3n,3o|15,16,17,18,19,1a,1b,1c,1d,1e,1f,1g,24,25,26,27,28,29,2a,2b,2c,2h,3a,3b,3c,3d,3e,3f,3g,3h,3i,3j,3k,3l,3m,3n,3o|15,16,17,18,19,1a,1b,1c,1d,1e,25,26,27,28,29,2a,2b,2h,3a,3b,3c,3d,3e,3f,3g,3h,3i,3j,3k,3l,3m,3n,3o,3p|15,16,17,18,19,1a,1b,1c,1d,25,26,27,28,29,2a,2b,3a,3b,3c,3d,3e,3f,3g,3h,3i,3j,3k,3l,3m,3n,3o,3p|15,16,17,18,19,1a,1b,1c,1d,26,27,28,29,2a,3a,3b,3c,3d,3e,3f,3g,3h,3i,3j,3k,3l,3m,3n,3o,3p|15,16,17,18,19,1a,1b,1c,26,27,28,29,3b,3c,3d,3e,3i,3j,3k,3l,3m,3n,3o,3p|14,15,16,17,18,19,1b,3b,3k,3l,3m,3n,3o,3y|14,15,16,17,18,19,1a,3l,3m,3n,3o,3z|14,15,16,17,18,3z|14,15,16,3n,3y|13,14,15,16,3w,3x|13,14,15,16|13,14,15,2r|13,14,15,19|14,15";
const STEP = 2.4, LON0 = -168, LAT0 = 78;
const DOT_PATH = DOTS.split("|").map((row, r) => row ? row.split(",").map((c) => `M${parseInt(c, 36)} ${r}h0`).join("") : "").join("");
const at = (lon: number, lat: number) => ({ x: (lon - LON0) / STEP, y: (LAT0 - lat) / STEP });

const BLUE = "#60A5FA", ORANGE = "#FB923C", PURPLE = "#C084FC";
export const FEATURES = [
  { title: "Global News", text: "Important stories from around the world, gathered from trusted news sources.", color: BLUE, ...at(-0.1, 51.5), side: "right" as const },
  { title: "Breaking Developments", text: "Stay updated on significant events and emerging situations as they unfold.", color: ORANGE, ...at(77.2, 28.6), side: "right" as const },
  { title: "Interactive World Map", text: "Explore events and developments through an interactive map.", color: PURPLE, ...at(-79.4, 43.7), side: "left" as const },
  { title: "The Bigger Picture", text: "See how different publishers cover the same story, side by side in one timeline.", color: BLUE, ...at(-46.6, -23.5), side: "right" as const },
];

export default function WorldKey({ tone = "dark" }: { tone?: "dark" | "light" }) {
  const [active, setActive] = useState<number | null>(null);
  const dark = tone === "dark";
  const shown = active === null ? null : FEATURES[active];
  return (
    <div className="relative" onPointerLeave={(e) => { if (e.pointerType === "mouse") setActive(null); }}>
      <svg viewBox="-2 -3 153 61" className="h-auto w-full overflow-visible" aria-hidden>
        <path d={DOT_PATH} fill="none" strokeLinecap="round" strokeWidth={0.62}
              stroke={dark ? "rgb(233 228 218 / .2)" : "rgb(var(--ink) / .16)"} />
        {FEATURES.map((f, i) => {
          const on = active === i;
          const w = f.title.length * 1.55 + 3;
          const lx = f.side === "right" ? f.x + 3.2 : f.x - 3.2 - w;
          return (
            <g key={f.title} className="cursor-pointer" onPointerEnter={(e) => { if (e.pointerType === "mouse") setActive(i); }}
               onClick={() => setActive(on ? null : i)}>
              {/* A wider invisible circle so the pin is easy to hit with a finger. */}
              <circle cx={f.x} cy={f.y} r={5.5} fill="transparent" />
              <circle cx={f.x} cy={f.y} r={on ? 5.2 : 3.1} fill={f.color} fillOpacity={on ? 0.24 : 0.14}
                      className="transition-all duration-300 ease-out motion-reduce:transition-none" />
              <circle cx={f.x} cy={f.y} r={on ? 2.5 : 1.9} fill={f.color}
                      className="transition-all duration-300 ease-out motion-reduce:transition-none" />
              <text x={f.x} y={f.y + 0.7} textAnchor="middle" fontSize={2.1} fontWeight={700} fill={dark ? "#16171C" : "#fff"}
                    className="pointer-events-none">{i + 1}</text>
              <g className={clsx("max-sm:hidden transition-opacity duration-300", active !== null && !on && "opacity-30")}>
                <rect x={lx} y={f.y - 2.3} width={w} height={4.6} rx={2.3}
                      fill={dark ? "rgb(22 23 28 / .85)" : "rgb(var(--surface) / .9)"} stroke={f.color} strokeOpacity={on ? 0.9 : 0.35} strokeWidth={0.25} />
                <text x={lx + 1.5} y={f.y + 0.95} fontSize={2.6} fontWeight={500} fill={dark ? "#E9E4DA" : "rgb(var(--ink))"}>{f.title}</text>
              </g>
            </g>
          );
        })}
      </svg>

      {/* Keyboard and screen-reader access: one button per pin, laid over it. */}
      {FEATURES.map((f, i) => (
        <button key={f.title} type="button" aria-label={`${f.title}: ${f.text}`} aria-expanded={active === i}
                onFocus={() => setActive(i)} onBlur={() => setActive(null)} onClick={() => setActive(i)}
                onPointerEnter={(e) => { if (e.pointerType === "mouse") setActive(i); }}
                className="absolute h-7 w-7 -translate-x-1/2 -translate-y-1/2 rounded-full outline-none focus-visible:ring-2 focus-visible:ring-[#60A5FA]/70"
                style={{ left: `${((f.x + 2) / 153) * 100}%`, top: `${((f.y + 3) / 61) * 100}%` }} />
      ))}

      {shown && <PinCard f={shown} dark={dark} />}
    </div>
  );
}

/* The note a pin opens: below a pin in the top half of the map, above one in the bottom half, kept inside the map. */
function PinCard({ f, dark }: { f: (typeof FEATURES)[number]; dark: boolean }) {
  const left = ((f.x + 2) / 153) * 100, top = ((f.y + 3) / 61) * 100;
  const below = top < 50;
  const align = left < 30 ? "0%" : left > 70 ? "-100%" : "-50%";
  return (
    <div role="tooltip" key={f.title}
         className={clsx("pin-card pointer-events-none absolute z-10 w-[15.5rem] rounded-xl border px-4 py-3 shadow-lg",
           dark ? "border-white/10 bg-[#1E2027]/95 text-white" : "border-line bg-surface/95 text-ink")}
         style={{ left: `${left}%`, top: `${top}%`,
                  transform: `translate(${align}, ${below ? "1.1rem" : "calc(-100% - 1.1rem)"})` }}>
      <span className="flex items-center gap-2 text-[0.92rem] font-semibold">
        <span aria-hidden className="h-2 w-2 rounded-full" style={{ background: f.color }} />{f.title}
      </span>
      <span className={clsx("mt-1 block text-[0.84rem] leading-snug", dark ? "text-[#B9B4AC]" : "text-muted")}>{f.text}</span>
    </div>
  );
}
