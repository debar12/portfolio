// the pages start out as a hand of cards. scrolling lays them down flat

const hand = document.querySelector('.hand');
const cards = [...hand.children];
const pics = cards.map((card) => card.querySelector('img'));
const page = document.documentElement;

let flat = 0; // 0 is in the hand, 1 is on the table
let start, last;
let moving = false;

const clamp = (low, x, high) => Math.min(Math.max(low, x), high);
const spring = (t) => (t > 0 ? 1 - Math.exp(-7 * t) * Math.cos(5.5 * t) : 0);

function draw(now) {
  const w = page.clientWidth;
  const h = page.clientHeight;
  const lift = parseFloat(getComputedStyle(hand).marginTop) * 0.6;
  const drop = h - hand.offsetTop + lift; // from the top of the hand to the bottom of the screen

  // how far down the page we are, a little behind so it feels smooth
  const goal = clamp(0, scrollY / Math.max(hand.offsetTop - h * 0.14, 100), 1);
  if (start === undefined) {
    start = last = now;
    flat = goal;
  }
  flat += (goal - flat) * (1 - Math.exp(-Math.max(now - last, 0) / 60));
  if (Math.abs(goal - flat) < 0.0005) flat = goal;
  last = now;

  // wide enough to look like a hand, and long enough to go off the screen
  const long = pics[0].offsetHeight / pics[0].offsetWidth;
  const width = Math.max(Math.min(w * 0.215, h * 0.42), (drop * 1.2) / long);
  const bend = width * clamp(3.2, w / 300, 4.8);
  const apart = clamp(width * 0.36, (w * 0.94 - width) / 5, width * 0.7) / bend;

  cards.forEach((card, i) => {
    const down = clamp(0, flat * 1.25 - i * 0.05, 1);
    const up = 1 - down * down * (3 - 2 * down);
    if (up === 0) {
      card.style.transform = '';
      return;
    }

    const dealt = spring((now - start) / 1000 - i * 0.05);
    const turn = (i - 2.5) * apart * up * dealt;
    const x = card.offsetLeft + card.offsetWidth / 2 - w / 2;
    const y = card.offsetTop - hand.offsetTop + lift;
    card.style.transform = `
      translate(${bend * Math.sin(turn) - x * up}px, ${bend * (1 - Math.cos(turn)) - y * up + drop * (1 - dealt)}px)
      rotate(${turn}rad)
      scale(${1 + (width / card.offsetWidth - 1) * up})`;
  });

  moving = flat !== goal || now - start < 1800;
  hand.classList.toggle('flat', flat > 0.9);
  hand.classList.toggle('moving', moving);
  if (moving) requestAnimationFrame(draw);
}

function wake() {
  if (moving) return;
  moving = true;
  last = performance.now();
  requestAnimationFrame(draw);
}

async function deal() {
  // wait for the pictures, but not forever
  const loaded = Promise.allSettled(pics.map((pic) => pic.decode()));
  await Promise.race([loaded, new Promise((done) => setTimeout(done, 1500))]);
  hand.classList.add('ready');
  wake();
  addEventListener('scroll', wake, { passive: true });
  addEventListener('resize', wake);
}

if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
  flat = 1;
  hand.classList.add('ready');
} else deal();

// a page that lies flat scrolls when you move over it
cards.forEach((card, i) => {
  card.addEventListener('pointermove', (e) => {
    if (flat < 1 || e.pointerType === 'touch') return;
    const box = pics[i].getBoundingClientRect();
    const at = clamp(0, ((e.clientY - box.top) / box.height) * 1.3 - 0.15, 1);
    pics[i].style.objectPosition = `0 ${at * 100}%`;
  });
  card.addEventListener('pointerleave', () => (pics[i].style.objectPosition = ''));
});

// copy the address
const button = document.querySelector('button');
const address = document.querySelector('footer a');

button.addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(address.textContent);
    button.textContent = 'copied';
  } catch {
    getSelection().selectAllChildren(address);
    button.textContent = 'selected';
  }
  setTimeout(() => (button.textContent = 'copy it'), 2000);
});
