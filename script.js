// Store seat numbers in arrays. Booked seats cannot be selected.
const ticketPrice = 200;
// Sample theatres, each with its own independent booking array.
const theatres = [
  {name: 'CineBook Grand', area: 'Banjara Hills', booked: ['A3','A4','B6','C2','C7','D4','E8']},
  {name: 'CineBook Luxe', area: 'HITEC City', booked: ['A1','B3','B4','D7']},
  {name: 'CineBook Central', area: 'Kukatpally', booked: ['A8','C3','C4','E1']}
];
let activeTheatre = null;
let bookedSeats = [];
let billUrl;

let selectedSeats = [];
const seatGrid = document.getElementById('seats');
const confirmButton = document.getElementById('confirm');
const popup = document.getElementById('confirmation');

// Create five rows of eight HTML buttons, with a central aisle.
function renderSeats() {
  seatGrid.innerHTML = '';
  for (const row of ['A', 'B', 'C', 'D', 'E']) {
    const label = document.createElement('span');
    label.className = 'row-label';
    label.textContent = row;
    seatGrid.appendChild(label);
    for (let number = 1; number <= 8; number++) {
      if (number === 5) seatGrid.appendChild(document.createElement('span'));
      const id = row + number;
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.seat = id;
      button.addEventListener('click', () => toggleSeat(id));
      seatGrid.appendChild(button);
      updateSeat(button);
    }
  }
}

// Apply the correct colour, symbol and accessible label to each seat.
function updateSeat(button) {
  const id = button.dataset.seat;
  const booked = bookedSeats.includes(id);
  const selected = selectedSeats.includes(id);
  const state = booked ? 'booked' : selected ? 'selected' : 'available';
  button.className = 'seat ' + state;
  button.disabled = booked;
  button.setAttribute('aria-label', id + ' ' + state);
  button.setAttribute('aria-pressed', String(selected));
  button.innerHTML = '<span aria-hidden="true">' + (booked ? '×' : selected ? '✓' : '○') + '</span><small>' + id + '</small>';
}

// Add or remove a seat when clicked.
function toggleSeat(id) {
  if (bookedSeats.includes(id)) return;
  if (selectedSeats.includes(id)) {
    selectedSeats = selectedSeats.filter(seat => seat !== id);
  } else {
    selectedSeats.push(id);
  }
  document.getElementById('status').textContent = '';
  updateSummary();
}

// Update the DOM and calculate the total price.
function updateSummary() {
  selectedSeats.sort();
  document.getElementById('selected-seats').textContent = selectedSeats.join(', ') || 'No seats selected';
  document.getElementById('count').textContent = selectedSeats.length;
  document.getElementById('total').textContent = '₹' + selectedSeats.length * ticketPrice;
  confirmButton.disabled = selectedSeats.length === 0;
  seatGrid.querySelectorAll('button').forEach(updateSeat);
}

// Confirm the booking and permanently mark seats as booked for this session.
confirmButton.addEventListener('click', () => {
  if (selectedSeats.length === 0) return;
  document.getElementById('receipt-movie').textContent = document.getElementById('movie-name').textContent + ' · 7:30 PM';
  document.getElementById('receipt-seats').textContent = selectedSeats.join(', ');
  document.getElementById('receipt-count').textContent = selectedSeats.length;
  document.getElementById('receipt-total').textContent = '₹' + selectedSeats.length * ticketPrice;
  const movie = document.getElementById('movie-name').textContent;
  const lines = ['CineBook | Booking receipt', 'Booking ID: CB-' + Date.now(),
    'Theatre: ' + activeTheatre.name, 'Location: ' + activeTheatre.area,
    'Movie: ' + movie, 'Showtime: 7:30 PM', 'Language: English',
    ...selectedSeats.reduce((rows, seat, i) => {
      if (i % 10 === 0) rows.push('Seats: ' + seat);
      else rows[rows.length - 1] += ', ' + seat;
      return rows;
    }, []), 'Ticket count: ' + selectedSeats.length, 'Price per ticket: INR 200',
    'TOTAL: INR ' + selectedSeats.length * ticketPrice, 'Demo booking - no payment collected.'];
  if (billUrl) URL.revokeObjectURL(billUrl);
  billUrl = URL.createObjectURL(makePDF(lines));
  document.getElementById('bill-preview').src = billUrl;
  document.getElementById('download-bill').href = billUrl;
  bookedSeats.push(...selectedSeats);
  selectedSeats = [];
  updateSummary();
  document.getElementById('status').textContent = 'Booking confirmed successfully.';
  popup.showModal();
});

document.getElementById('close').addEventListener('click', () => popup.close());
document.getElementById('reset').addEventListener('click', () => {
  selectedSeats = [];
  document.getElementById('status').textContent = '';
  updateSummary();
});
// Choose a theatre before opening its seating plan.
const theatreList = document.getElementById('theatres');
theatres.forEach(theatre => {
  const button = document.createElement('button');
  button.className = 'theatre-option';
  button.textContent = theatre.name + ' | ' + theatre.area;
  button.setAttribute('aria-pressed', 'false');
  button.addEventListener('click', () => {
    activeTheatre = theatre;
    bookedSeats = theatre.booked;
    selectedSeats = [];
    theatreList.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b === button)));
    document.getElementById('booking-layout').hidden = false;
    document.getElementById('theatre-label').textContent = theatre.name;
    document.getElementById('status').textContent = '';
    renderSeats();
    updateSummary();
  });
  theatreList.appendChild(button);
});

// Build a small, genuine PDF using the browser Blob API (no libraries).
function makePDF(lines) {
  const escapePDF = value => value.replace(/[\\()]/g, '\\$&');
  const stream = 'BT /F1 18 Tf 40 550 Td (' + escapePDF(lines[0]) + ') Tj /F1 12 Tf ' +
    lines.slice(1).map(line => '0 -27 Td (' + escapePDF(line) + ') Tj').join('\n') + ' ET';
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 420 600] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    '<< /Length ' + stream.length + ' >>\nstream\n' + stream + '\nendstream'
  ];
  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  objects.forEach((object, i) => {
    offsets.push(pdf.length);
    pdf += (i + 1) + ' 0 obj\n' + object + '\nendobj\n';
  });
  const start = pdf.length;
  pdf += 'xref\n0 6\n0000000000 65535 f \n';
  offsets.slice(1).forEach(offset => pdf += String(offset).padStart(10, '0') + ' 00000 n \n');
  pdf += 'trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n' + start + '\n%%EOF';
  return new Blob([pdf], {type: 'application/pdf'});
}
