export class LedgerReader {
  constructor(content, root = 'assets/', onCast = () => {}) {
    this.content = content;
    this.root = root;
    this.onCast = onCast;
    this.page = 0;
    this.overlay = document.getElementById('reader');
    this.image = document.getElementById('reader-image');
    this.kicker = document.getElementById('reader-kicker');
    this.title = document.getElementById('reader-title');
    this.subtitle = document.getElementById('reader-subtitle');
    this.body = document.getElementById('reader-body');
    this.notes = document.getElementById('reader-notes');
    this.counter = document.getElementById('reader-counter');
    this.prev = document.getElementById('reader-prev');
    this.next = document.getElementById('reader-next');
    this.closeButton = document.getElementById('reader-close');
    this.castButton = document.getElementById('reader-cast');
    this.open = this.open.bind(this);
    this.close = this.close.bind(this);
    this.nextPage = this.nextPage.bind(this);
    this.prevPage = this.prevPage.bind(this);
    this.closeButton.addEventListener('click', this.close);
    this.prev.addEventListener('click', this.prevPage);
    this.next.addEventListener('click', this.nextPage);
    this.castButton.addEventListener('click', () => {
      this.close();
      this.onCast();
    });
    this.overlay.addEventListener('click', (event) => {
      if (event.target === this.overlay) this.close();
    });
    let touchStartX = null;
    this.overlay.addEventListener('touchstart', (event) => {
      touchStartX = event.changedTouches[0].clientX;
    }, { passive: true });
    this.overlay.addEventListener('touchend', (event) => {
      if (touchStartX === null) return;
      const delta = event.changedTouches[0].clientX - touchStartX;
      if (Math.abs(delta) > 55) delta < 0 ? this.nextPage() : this.prevPage();
      touchStartX = null;
    }, { passive: true });
  }

  get isOpen() { return !this.overlay.hidden; }

  open() {
    this.page = 0;
    this.overlay.hidden = false;
    document.body.classList.add('is-reading');
    this.render();
    this.closeButton.focus({ preventScroll: true });
  }

  close() {
    this.overlay.hidden = true;
    document.body.classList.remove('is-reading');
  }

  nextPage() {
    this.page = Math.min(this.content.folios.length, this.page + 1);
    this.render();
  }

  prevPage() {
    this.page = Math.max(0, this.page - 1);
    this.render();
  }

  render() {
    const isCover = this.page === 0;
    this.prev.disabled = this.page === 0;
    this.next.disabled = this.page === this.content.folios.length;
    if (isCover) {
      this.image.src = this.root + 'book/cover-reader.png';
      this.image.alt = 'The Drape Ledger cover';
      this.kicker.textContent = 'The Drape Ledger';
      this.title.textContent = 'A field ledger of cut, fold and drape';
      this.subtitle.textContent = 'Eight studies from the workroom';
      this.body.textContent = 'Read the plates in order, or open one at random. Each study records a decision made at the cutting table: where to place the grain, when to release a seam, and how much fullness to leave in the cloth.';
      this.notes.replaceChildren();
      this.counter.textContent = 'Cover';
      return;
    }
    const folio = this.content.folios[this.page - 1];
    const number = String(this.page).padStart(2, '0');
    this.image.src = this.root + `book/plate-${number}.png`;
    this.image.alt = `${folio[0]} pattern plate`;
    this.kicker.textContent = `Plate ${number} / 08`;
    this.title.textContent = folio[0];
    this.subtitle.textContent = folio[1];
    this.body.textContent = folio[3];
    this.notes.replaceChildren();
    for (const note of [folio[4], folio[5]]) {
      const item = document.createElement('li');
      item.textContent = note;
      this.notes.append(item);
    }
    this.counter.textContent = `${number} / 08`;
  }
}
