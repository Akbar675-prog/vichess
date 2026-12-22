'use strict';

var CONFIG = {
  baseUrl: 'https://vichess-assets.visora.my.id',
  paths: {
    botsAvatars: '/bots_avatars/',
    coachesAvatars: '/coaches_avatars/',
    coachesIcons: '/coaches_icons/',
    coachesGreetings: '/coaches_greetings/',
    rawPieces: '/raw/'
  },
  sounds: {
    inGameBase: '/sounds/in_game/',
    brilliant: '/sounds/matches_review/brilliant.mp3',
    files: {
      move_self: 'move-self.mp3',
      move_opponent: 'move_opponent.mp3',
      crm_capture: 'crm_capture.mp3',
      castle: 'castle.mp3',
      move_check: 'move_check.mp3',
      promote: 'promote.mp3',
      game_end: 'game_end.mp3',
      illegal: 'illegal.mp3',
      warn60: 'event-warning-60s.mp3',
      warn10: 'tenseconds.mp3'
    }
  },
  rive: {
    supported: ['levy', 'magnus', 'hikaru', 'mittens'],
    stateMachineName: 'State Machine 1',
    visemeInputName: 'viseme'
  }
};

var $ = function (id) { return document.getElementById(id); };
var profile = null, guest = false, G = null;
var PROV = 5;

