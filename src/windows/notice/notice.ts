import { OWGames } from '@overwolf/overwolf-api-ts';
import { currentNotice, Notice } from '../../lib/notice';

const kTexts: Record<Notice, [title: string, text: string]> = {
  menus: ['Stay in Overwatch', 'Reading the map vote and bans'],
  score: ['Stay in Overwatch', 'Reading the final score'],
  done: ['You can switch windows now', 'Pick Advisor has what it needs'],
  missed: ['You can switch windows now', "Some of the screen couldn't be read"]
};

function show() {
  const notice = currentNotice();
  const [title, text] = kTexts[notice];

  document.getElementById('notice').className = notice;
  document.getElementById('title').textContent = title;
  document.getElementById('text').textContent = text;
}

// Bottom right, clear of the vote, the bans and the places the app reads
async function moveToCorner() {
  const { logicalWidth, logicalHeight } = await OWGames.getRunningGameInfo();

  overwolf.windows.getCurrentWindow(({ window: { id, width, height } }) =>
    overwolf.windows.changePosition(
      id, Math.round(logicalWidth - width - 24), Math.round(logicalHeight * 0.87 - height)
    )
  );
}

show();
moveToCorner();
window.addEventListener('storage', show);
