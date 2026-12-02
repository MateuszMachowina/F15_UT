let players = [];
let cardsById = {};

const PACK_PRICE = 50000;

function parsePrice(value) {
  const n = parseFloat(String(value).replace(',', '.'));
  return Number.isFinite(n) ? Math.round(n) : 0;
}

fetch('players.json')
  .then(res => res.json())
  .then(data => {
    data.forEach(p => { p.price = parsePrice(p.Coins); });
    players = data;
    cardsById = Object.fromEntries(data.map(p => [p.card_id, p]));
    updateHud();
    if (typeof clubOnDataLoaded === 'function') clubOnDataLoaded();
    if (typeof renderSquad === 'function') renderSquad();
  });

function updateHud() {
  const coinsEl = document.getElementById('hud-coins');
  const clubEl = document.getElementById('hud-club');
  const packsEl = document.getElementById('hud-packs');
  const warnEl = document.getElementById('hud-warn');
  if (!coinsEl || !clubEl || typeof Save === 'undefined') return;

  const size = Save.clubSize();
  const stats = Save.get().stats || {};
  coinsEl.textContent = Save.getCoins().toLocaleString('en-US');
  clubEl.textContent = players.length
    ? `${size.unique} / ${players.length}`
    : `${size.unique}`;
  clubEl.title = `${size.total} cards total (including duplicates)`;
  if (packsEl) packsEl.textContent = stats.packsOpened || 0;
  if (warnEl) warnEl.style.display = Save.isAvailable() ? 'none' : 'block';
}

if (typeof Save !== 'undefined') Save.onChange(updateHud);
document.addEventListener('DOMContentLoaded', () => {
  updateHud();
  showView('menu');
});

function showView(view) {
  const menu = document.getElementById('menu');
  menu.style.display = view === 'menu' ? 'flex' : 'none';
  if (view === 'menu') {
    menu.style.justifyContent = 'center';
    menu.style.alignItems = 'center';
    menu.style.height = '100vh';
  }

  document.getElementById('pack-container').style.display = view === 'pack' ? 'flex' : 'none';
  document.getElementById('club-container').style.display = view === 'club' ? 'flex' : 'none';
  document.getElementById('squad-container').style.display = view === 'squad' ? 'flex' : 'none';

  // the logo stays visible behind an opened pack (it is part of the screenshot)
  const logo = document.getElementById('main-logo');
  logo.style.visibility = (view === 'club' || view === 'squad') ? 'hidden' : 'visible';

  document.getElementById('nav').style.display = view === 'pack' ? 'none' : 'flex';

  const navBackdrop = document.getElementById('nav-backdrop');
  if (navBackdrop) navBackdrop.style.display = view === 'club' ? 'block' : 'none';
  document.getElementById('nav-menu').classList.toggle('active', view === 'menu');
  document.getElementById('nav-club').classList.toggle('active', view === 'club');
  document.getElementById('nav-squad').classList.toggle('active', view === 'squad');

  if (view !== 'squad' && typeof pickerRemember === 'function') {
    pickerRemember();
  }

  const packsItem = document.getElementById('hud-packs-item');
  if (packsItem) packsItem.style.display = (view === 'menu' || view === 'pack') ? 'flex' : 'none';
  const resetBtn = document.getElementById('reset-save');
  if (resetBtn) resetBtn.style.display = (view === 'menu' || view === 'pack') ? 'inline-block' : 'none';
  if (view !== 'menu' && view !== 'pack' && typeof disarmReset === 'function') disarmReset();
}

function weightedRandomPlayer(playersArray) {
  const weighted = [];

  playersArray.forEach(player => {
    let weight = Math.max(1, 101 - player.RAT);

    let rarityMultiplier = 1;
    if (["IF", "MOTM", "POTY", "RB", "Futties"].includes(player.VER)) {
      rarityMultiplier = 0.5;
    } else if (["TOTS", "TOTY", "Legend"].includes(player.VER)) {
      rarityMultiplier = 0.3;
    }

    weight = Math.max(1, Math.floor(weight * rarityMultiplier));

    for (let i = 0; i < weight; i++) {
      weighted.push(player);
    }
  });

  const index = Math.floor(Math.random() * weighted.length);
  return weighted[index];
}

function drawUniquePlayers(count) {
  if (players.length < count) return [];

  const result = [];
  const copy = [...players];

  while (result.length < count) {
    const player = weightedRandomPlayer(copy);
    result.push(player);

    for (let i = copy.length - 1; i >= 0; i--) {
      if (copy[i].player_id === player.player_id) {
        copy.splice(i, 1);
      }
    }
  }

  return result;
}

function openPack() {
  if (!players.length) {
    alert("Player data not loaded yet!");
    return;
  }

  if (typeof Save !== 'undefined' && Save.getCoins() < PACK_PRICE) {
    alert(`Not enough coins! Opening a pack costs ${PACK_PRICE.toLocaleString('en-US')} coins.`);
    updateHud();
    return;
  }

  showView('pack');

  const cardsDiv = document.getElementById('cards');
  cardsDiv.innerHTML = '';

  const drawnPlayers = drawUniquePlayers(6);

  const added = Save.addCards(drawnPlayers.map(p => p.card_id));
  Save.addCoins(-PACK_PRICE);
  Save.recordPack();

  drawnPlayers.forEach((player, i) => {
    const card = renderCard(player, { isNew: added[i].isNew });
    cardsDiv.appendChild(card);

    setTimeout(() => card.classList.add('show'), i * 200 + 50);
  });
}

function resetPack() {
  document.getElementById('cards').innerHTML = '';
  showView('menu');
}

let resetArmed = false;
let resetTimer = null;

function disarmReset() {
  resetArmed = false;
  clearTimeout(resetTimer);
  const btn = document.getElementById('reset-save');
  if (btn) {
    btn.textContent = 'Reset save';
    btn.classList.remove('armed');
  }
}

function refreshAfterReset() {
  updateHud();
  if (typeof pickerClearMemory === 'function') pickerClearMemory();
  if (typeof clubOnDataLoaded === 'function') clubOnDataLoaded();
  if (typeof renderTeams === 'function') renderTeams();
  if (typeof renderSquad === 'function') renderSquad();
  resetPack();
}

function handleResetClick() {
  const btn = document.getElementById('reset-save');
  if (!btn || typeof Save === 'undefined') return;

  if (!resetArmed) {
    resetArmed = true;
    btn.textContent = 'Confirm reset?';
    btn.classList.add('armed');
    clearTimeout(resetTimer);
    resetTimer = setTimeout(disarmReset, 4000);
    return;
  }

  disarmReset();
  Save.reset();
  refreshAfterReset();
}

document.addEventListener('DOMContentLoaded', () => {
  const btn = document.getElementById('reset-save');
  if (!btn) return;
  btn.title = 'Reset the whole save (coins, club, squads)';
  btn.addEventListener('click', handleResetClick);
});