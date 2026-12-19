import timberSplit from "./microgames/timber-split.js";
import appleAim from "./microgames/apple-aim.js";
import gloveCatch from "./microgames/glove-catch.js";
import stayAloft from "./microgames/stay-aloft.js";
import pinPickup from "./microgames/pin-pickup.js";
import contactHit from "./microgames/contact-hit.js";
import courtRally from "./microgames/court-rally.js";
import laneStroke from "./microgames/lane-stroke.js";
import circleThrow from "./microgames/circle-throw.js";
import stackSteady from "./microgames/stack-steady.js";
import greenPutt from "./microgames/green-putt.js";
import rampLeap from "./microgames/ramp-leap.js";
import cloudClimb from "./microgames/cloud-climb.js";
import pyramidDrop from "./microgames/pyramid-drop.js";
import barLift from "./microgames/bar-lift.js";
import iceSweep from "./microgames/ice-sweep.js";
import highShot from "./microgames/high-shot.js";
import trackHurdles from "./microgames/track-hurdles.js";
import netGuard from "./microgames/net-guard.js";
import ropeTiming from "./microgames/rope-timing.js";
import skyBell from "./microgames/sky-bell.js";
import netSpike from "./microgames/net-spike.js";
import streetBoard from "./microgames/street-board.js";
import snowGate from "./microgames/snow-gate.js";
import ringBout from "./microgames/ring-bout.js";

export const GAMES = [
  timberSplit, appleAim, gloveCatch, stayAloft, pinPickup,
  contactHit, courtRally, laneStroke, circleThrow, stackSteady,
  greenPutt, rampLeap, cloudClimb, pyramidDrop, barLift,
  iceSweep, highShot, trackHurdles, netGuard, ropeTiming,
  skyBell, netSpike, streetBoard, snowGate, ringBout,
];

export const byId = Object.fromEntries(GAMES.map((g) => [g.id, g]));

export const SPEED_POOLS = {
  1: [
    "lane-stroke", "stack-steady", "rope-timing", "ramp-leap", "court-rally",
    "timber-split", "green-putt", "bar-lift", "sky-bell", "apple-aim",
  ],
  2: [
    "high-shot", "pyramid-drop", "track-hurdles", "glove-catch",
    "snow-gate", "net-guard", "net-spike", "ice-sweep",
  ],
  3: [
    "stay-aloft", "circle-throw", "contact-hit", "street-board",
    "pin-pickup", "cloud-climb",
  ],
};
