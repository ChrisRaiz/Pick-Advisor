export const kGamesFeatures = new Map<number, string[]>([
  // Overwatch
  [
    10844,
    [
      'game_info',
      'match_info',
      'kill',
      'death',
      'assist',
      'roster'
    ]
  ],
]);

export const kGameClassIds = Array.from(kGamesFeatures.keys());

export const kWindowNames = {
  inGame: 'in_game',
  desktop: 'desktop',
  notice: 'notice'
};

export const kHotkeys = {
  toggle: 'pick_advisor_showhide',
  capture: 'pick_advisor_capture'
};
