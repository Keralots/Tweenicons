// Groups for the showcase page. An icon goes where its id is listed, else where
// its Home Assistant domain points, else to "home".
'use strict';

const GROUPS = {
  weather: 'Weather', lights: 'Lights', climate: 'Climate', security: 'Security',
  doors: 'Doors and covers', kitchen: 'Kitchen', home: 'Household', energy: 'Energy and water',
  sensors: 'Sensors', media: 'Media', tech: 'Network and tech', pc: 'PC monitoring',
  garden: 'Garden and pets',
  people: 'People and travel', controls: 'Controls'
};

const DOMAINS = {
  weather: 'weather sun',
  lights: 'light',
  climate: 'climate fan humidifier',
  security: 'alarm_control_panel lock camera siren',
  doors: 'cover',
  energy: 'valve water_heater',
  sensors: 'sensor',
  media: 'media_player remote',
  garden: 'lawn_mower plant',
  people: 'device_tracker person zone',
  controls: 'automation input_button calendar conversation counter event group tag notify scene schedule select todo tts script timer update assist_satellite'
};

const IDS = {
  weather: 'snow rain storm rainbow fog tornado sunrise umbrella moon-phase season weather-station precipitation wind-direction wind-speed',
  climate: 'portable-heater patio-heater fireplace wood-stove floor-heating sauna towel-warmer heat cold heat-pump boiler duct-damper',
  security: 'badge-reader fingerprint keypad key shield tamper motion-sensor glass-break vibration smoke gas-co gas-leak fire-extinguisher electric-fence privacy safe sound-detected parcel-locker',
  doors: 'door door-double window opening pet-door doorbell elevator drawer wardrobe',
  kitchen: 'air-fryer blender coffee-maker coffee-cup cooking-pot freezer fridge grill ice-maker induction-hob kettle microwave oven pizza-oven rice-cooker stand-mixer toaster wine dishwasher eggs meal range-hood water-dispenser sink',
  energy: 'circuit-breaker fuse generator outlet smart-plug plug-contact power-strip power-supply power-button solar solar-roof battery battery-charging home-battery ev-charger charging-pad pylon wind-turbine energy meter voltage frequency water-pump water-leak water-meter water-tank water-flow gas-cylinder fuel eco-mode',
  pc: 'cpu cpu-temp cpu-clock cpu-power gpu gpu-temp gpu-memory gpu-clock gpu-power gpu-fan ram ssd ssd-temp hard-drive disk-usage disk-read disk-write network-upload network-download case-fan cpu-cooler aio-pump motherboard motherboard-temp fps pc-tower pc-tower-fans',
  tech: 'computer mouse keyboard laptop tablet phone smartwatch printer printer-3d nas server-rack database chip router ethernet wifi cell-tower satellite-dish firewall cloud-sync usb-drive backup globe data-rate signal-strength speed-test statistics game-console drone soldering-iron',
  sensors: 'earthquake light-detected',
  media: 'microphone speaker-mute party-mode',
  garden: 'aquarium fountain pool pool-cover irrigation sprinkler greenhouse soil-moisture pollen flower tree beehive birdhouse campfire tent cat dog pet pet-feeder flood',
  people: 'airplane bicycle boat bus scooter train tram truck taxi parking tire-pressure backpack balloon stroller vacation home-away work-from-home workday workout distance target ball trophy',
  controls: 'switch rocker-switch check message email ai-agent hourglass alarm-clock dice cost'
};

// Companion variants: another motion for the same picture, which a player swaps in at rest.
// Galleries show one with its main icon, not as a separate pick.
const COMPANIONS = { 'temperature-falling': 'temperature', 'humidity-falling': 'humidity' };

function lookup(map) {
  const out = {};
  for (const group in map) for (const key of map[group].split(' ')) {
    if (out[key]) throw new Error(`tools/groups.js lists "${key}" twice`);
    out[key] = group;
  }
  return out;
}

const byId = lookup(IDS), byDomain = lookup(DOMAINS);

module.exports = {
  GROUPS, COMPANIONS,
  ids: Object.keys(byId),
  groupOf: m => byId[m.id] || byDomain[m.ha && m.ha.domain] || 'home'
};
