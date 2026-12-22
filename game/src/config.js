// Lantern Harbour Kart — race configuration: title-as-spec, the eight festival
// drivers, item definitions and every tuning constant the other modules share.
export const TITLE = 'LANTERN HARBOUR KART';
export const TITLE_SPEC = 'Drift the festival pier, boost past 7 rivals, cross the finish first';
export const CAPTION = 'Drift the bend  →  charge the boost  →  slingshot past your rivals';
export const LAPS = 3;
export const SEGMENT_LENGTH = 200;      // world units per road segment
export const ROAD_WIDTH = 2150;         // half-width of the drivable pier road
export const DRAW_DISTANCE = 92;        // segments drawn ahead of the camera
export const CAMERA_HEIGHT = 1180;
export const CAMERA_DEPTH = 0.84;       // 1 / tan(fov/2)
export const PLAYER_Z = CAMERA_HEIGHT * CAMERA_DEPTH;
export const MAX_SPEED = SEGMENT_LENGTH * 62;   // ~12,400 units/s at full chat
export const BOOST_SPEED = MAX_SPEED * 1.34;
export const OFFROAD_LIMIT = MAX_SPEED * 0.34;
export const ACCEL = MAX_SPEED / 4.2;
export const BRAKE = -MAX_SPEED * 0.9;
export const DECEL = -MAX_SPEED / 6;
export const CENTRIFUGAL = 0.31;        // how hard bends throw the kart outward
export const VIEW_W = 1280;
export const VIEW_H = 720;

// Eight original animal drivers of the harbour festival. `ear` picks the head
// silhouette the renderer draws; colours keep every kart distinct at a glance.
export const DRIVERS = [
  { name: 'YOU · Pippa', short: 'Pippa', animal: 'cat',    ear: 'point', colour: '#ffcf3f', trim: '#e23b3b', scarf: '#0e9594' },
  { name: 'Bram',        short: 'Bram',  animal: 'badger', ear: 'round', colour: '#3fa7ff', trim: '#123a6b', scarf: '#ffffff' },
  { name: 'Suki',        short: 'Suki',  animal: 'fox',    ear: 'point', colour: '#ff7a2f', trim: '#7a2d0c', scarf: '#2fbf71' },
  { name: 'Moss',        short: 'Moss',  animal: 'frog',   ear: 'frog',  colour: '#39c96b', trim: '#14532d', scarf: '#ffcf3f' },
  { name: 'Vera',        short: 'Vera',  animal: 'owl',    ear: 'tuft',  colour: '#9b5cff', trim: '#3b1d73', scarf: '#ffd7f2' },
  { name: 'Tobin',       short: 'Tobin', animal: 'otter',  ear: 'round', colour: '#ff5c8a', trim: '#7a1436', scarf: '#3fa7ff' },
  { name: 'Gertie',      short: 'Gertie',animal: 'goat',   ear: 'horn',  colour: '#f4f1e6', trim: '#0f766e', scarf: '#ff7a2f' },
  { name: 'Nix',         short: 'Nix',   animal: 'penguin',ear: 'none',  colour: '#26324d', trim: '#f4f1e6', scarf: '#ffcf3f' },
];

// Pickup items. Weighted by race position in world.js: leaders get defence,
// chasers get the comeback tools, so a race is never settled early.
export const ITEMS = {
  tart:   { id: 'tart',   name: 'Turbo Tart',    icon: 'TART',   colour: '#ff8a3d', blurb: 'a jammy burst of speed' },
  bubble: { id: 'bubble', name: 'Bubble Shield', icon: 'SHIELD', colour: '#54d8ff', blurb: 'blocks one hit, soap or bump' },
  soap:   { id: 'soap',   name: 'Soap Slick',    icon: 'SOAP',   colour: '#b8f26d', blurb: 'drop it — the next kart spins' },
  bell:   { id: 'bell',   name: 'Harbour Bell',  icon: 'BELL',   colour: '#ffd93d', blurb: 'rings rivals wobbly for 2s' },
};
export const ITEM_IDS = Object.keys(ITEMS);
