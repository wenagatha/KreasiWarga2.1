(function () {
  'use strict';

  // Pemilih tanggal dan waktu khusus untuk form jadwal lomba.
  document.querySelectorAll('[data-schedule-field]').forEach(function (field) {
    var dateInput = field.querySelector('.schedule-date');
    var timeInput = field.querySelector('.schedule-time');
    var valueInput = field.querySelector('[data-schedule-value]');
    var calendar = null;
    var visibleMonth = null;
    var selectedDate = null;

    if (!dateInput || !timeInput || !valueInput) { return; }

    function parseValue() {
      if (!valueInput.value) { return null; }
      var match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(valueInput.value);
      if (!match) { return null; }
      var date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
      timeInput.value = match[4] + ':' + match[5];
      return date;
    }

    function formatDisplay(date) {
      var months = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Ags', 'Sep', 'Okt', 'Nov', 'Des'];
      return String(date.getDate()).padStart(2, '0') + ' ' +
        months[date.getMonth()] + ' ' + date.getFullYear();
    }

    function formatValue(date) {
      var year = date.getFullYear();
      var month = String(date.getMonth() + 1).padStart(2, '0');
      var day = String(date.getDate()).padStart(2, '0');
      return year + '-' + month + '-' + day + 'T' + (timeInput.value || '00:00');
    }

    function closeCalendar() {
      if (calendar) {
        calendar.remove();
        calendar = null;
      }
    }

    function renderCalendar() {
      if (!calendar) { return; }
      var year = visibleMonth.getFullYear();
      var month = visibleMonth.getMonth();
      var firstDay = new Date(year, month, 1);
      var startOffset = (firstDay.getDay() + 6) % 7;
      var daysInMonth = new Date(year, month + 1, 0).getDate();
      var monthName = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'][month];
      var html = '<div class="schedule-calendar-head">' +
        '<button type="button" data-calendar-prev aria-label="Bulan sebelumnya">&#8249;</button>' +
        '<strong>' + monthName + ' ' + year + '</strong>' +
        '<button type="button" data-calendar-next aria-label="Bulan berikutnya">&#8250;</button>' +
        '</div>' +
        '<div class="schedule-calendar-week"><span>Sen</span><span>Sel</span><span>Rab</span><span>Kam</span><span>Jum</span><span>Sab</span><span>Min</span></div>' +
        '<div class="schedule-calendar-grid">';

      for (var i = 0; i < startOffset; i++) {
        html += '<span></span>';
      }

      for (var day = 1; day <= daysInMonth; day++) {
        var isSelected = selectedDate && selectedDate.getFullYear() === year &&
          selectedDate.getMonth() === month && selectedDate.getDate() === day;
        html += '<button type="button" data-calendar-day="' + day + '"' +
          (isSelected ? ' class="is-selected"' : '') + '>' + day + '</button>';
      }

      html += '</div><button type="button" class="schedule-calendar-today" data-calendar-today>Pilih hari ini</button>';
      calendar.innerHTML = html;

      calendar.querySelector('[data-calendar-prev]').addEventListener('click', function () {
        visibleMonth = new Date(year, month - 1, 1);
        renderCalendar();
      });
      calendar.querySelector('[data-calendar-next]').addEventListener('click', function () {
        visibleMonth = new Date(year, month + 1, 1);
        renderCalendar();
      });
      calendar.querySelector('[data-calendar-today]').addEventListener('click', function () {
        chooseDate(new Date());
      });
      calendar.querySelectorAll('[data-calendar-day]').forEach(function (button) {
        button.addEventListener('click', function () {
          chooseDate(new Date(year, month, Number(button.getAttribute('data-calendar-day'))));
        });
      });
    }

    function chooseDate(date) {
      selectedDate = date;
      visibleMonth = new Date(date.getFullYear(), date.getMonth(), 1);
      dateInput.value = formatDisplay(date);
      valueInput.value = formatValue(date);
      closeCalendar();
    }

    selectedDate = parseValue();
    visibleMonth = selectedDate ? new Date(selectedDate.getFullYear(), selectedDate.getMonth(), 1) : new Date();

    dateInput.addEventListener('click', function () {
      if (calendar) { closeCalendar(); return; }
      calendar = document.createElement('div');
      calendar.className = 'schedule-calendar';
      field.appendChild(calendar);
      renderCalendar();
    });

    timeInput.addEventListener('change', function () {
      if (selectedDate) {
        valueInput.value = formatValue(selectedDate);
      }
    });

    field.closest('form')?.addEventListener('click', function (event) {
      if (calendar && !field.contains(event.target)) { closeCalendar(); }
    });

    field.closest('form')?.addEventListener('submit', function (event) {
      if (field.querySelector('.schedule-date')?.required && !valueInput.value) {
        event.preventDefault();
        dateInput.focus();
        dateInput.classList.add('is-invalid');
        dateInput.setAttribute('aria-invalid', 'true');
      }
      if (selectedDate) {
        valueInput.value = formatValue(selectedDate);
      }
    });
  });

  // Tampilkan nama file terpilih pada area unggah dan beri efek saat file diseret.
  document.querySelectorAll('label.upload').forEach(function (zone) {
    var input = zone.querySelector('input[type="file"]');
    var label = zone.querySelector('[data-file-label]');
    if (!input) { return; }

    input.addEventListener('change', function () {
      if (label) {
        label.textContent = input.files.length ? input.files[0].name + ' (' + (input.files[0].size / 1048576).toFixed(1).replace('.', ',') + ' MB)' : '';
      }
    });
    ['dragenter', 'dragover'].forEach(function (name) {
      zone.addEventListener(name, function (event) { event.preventDefault(); zone.classList.add('drag'); });
    });
    ['dragleave', 'drop'].forEach(function (name) {
      zone.addEventListener(name, function () { zone.classList.remove('drag'); });
    });
    zone.addEventListener('drop', function (event) {
      event.preventDefault();
      if (event.dataTransfer && event.dataTransfer.files.length) {
        input.files = event.dataTransfer.files;
        input.dispatchEvent(new Event('change'));
      }
    });
  });

  // Konfirmasi sebelum aksi yang tidak bisa dibatalkan.
  document.querySelectorAll('form[data-confirm]').forEach(function (form) {
    form.addEventListener('submit', function (event) {
      if (!window.confirm(form.getAttribute('data-confirm'))) { event.preventDefault(); }
    });
  });

  // Tutup menu mobile saat salah satu tautan diklik.
  document.querySelectorAll('.mnav a').forEach(function (link) {
    link.addEventListener('click', function () {
      var menu = link.closest('details');
      if (menu) { menu.removeAttribute('open'); }
    });
  });

  // Popover notifikasi pada Beranda peserta.
  document.querySelectorAll('[data-notification-popover]').forEach(function (popover) {
    var toggle = popover.querySelector('[data-notification-toggle]');
    var sheet = popover.querySelector('[data-notification-sheet]');

    if (!toggle || !sheet) { return; }

    function closePopover() {
      sheet.hidden = true;
      toggle.setAttribute('aria-expanded', 'false');
    }

    toggle.addEventListener('click', function () {
      var willOpen = sheet.hidden;
      sheet.hidden = !willOpen;
      toggle.setAttribute('aria-expanded', willOpen ? 'true' : 'false');
    });

    document.addEventListener('click', function (event) {
      if (!popover.contains(event.target)) { closePopover(); }
    });

    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape') { closePopover(); }
    });
  });

  // Slider ilustrasi hero: tiga foto, berganti otomatis, dan dapat dipilih manual.
  document.querySelectorAll('[data-hero-slider]').forEach(function (slider) {
    var slides = Array.from(slider.querySelectorAll('[data-hero-slide]'));
    var dots = Array.from(slider.querySelectorAll('[data-hero-dot]'));
    var activeIndex = 0;
    var timer;

    if (slides.length !== 3 || dots.length !== 3) { return; }

    function showSlide(index) {
      activeIndex = index;
      slides.forEach(function (slide, slideIndex) {
        var active = slideIndex === index;
        slide.classList.toggle('is-active', active);
        slide.setAttribute('aria-hidden', active ? 'false' : 'true');
      });
      dots.forEach(function (dot, dotIndex) {
        var active = dotIndex === index;
        dot.classList.toggle('is-active', active);
        if (active) {
          dot.setAttribute('aria-current', 'true');
        } else {
          dot.removeAttribute('aria-current');
        }
      });
    }

    function stopSlider() {
      window.clearInterval(timer);
    }

    function startSlider() {
      stopSlider();
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { return; }
      timer = window.setInterval(function () {
        showSlide((activeIndex + 1) % slides.length);
      }, 4500);
    }

    dots.forEach(function (dot, index) {
      dot.addEventListener('click', function () {
        showSlide(index);
        startSlider();
      });
    });

    slider.addEventListener('mouseenter', stopSlider);
    slider.addEventListener('mouseleave', startSlider);
    slider.addEventListener('focusin', stopSlider);
    slider.addEventListener('focusout', startSlider);

    showSlide(0);
    startSlider();
  });
})();
