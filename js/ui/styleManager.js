export async function createStyleManager({ presenterSync } = {}) {
  const STYLE_ID = 'customStyleOverrides';
  const STORAGE_KEY = 'crossword_custom_theme_v1';

  function ensureStyleTag() {
    let style = document.getElementById(STYLE_ID);
    if (!style) {
      style = document.createElement('style');
      style.id = STYLE_ID;
      document.head.appendChild(style);
    }
    return style;
  }

  function applyTheme(cssText, name = 'CSS tùy chỉnh', persist = true) {
    const css = String(cssText || '');
    ensureStyleTag().textContent = css;
    if (persist) {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify({ name, css }));
      } catch (error) {
        console.warn('Không thể lưu theme (CSS có thể quá lớn):', error);
      }
    }
    presenterSync?.syncStyle?.(css);
    updateStatus(name);
  }

  let statusEl;
  function updateStatus(name) {
    if (statusEl) statusEl.textContent = `Đang dùng: ${name}`;
  }

  // Tạo giao diện quản lý theme mà không cần sửa index.html.
  const toolbar = document.querySelector('.controls-bar') || document.body;
  const openBtn = document.createElement('button');
  openBtn.type = 'button';
  openBtn.className = 'btn btn-secondary';
  openBtn.textContent = '🎨 Giao diện';
  openBtn.title = 'Chọn theme hoặc tải CSS riêng';
  toolbar.appendChild(openBtn);

  const dialog = document.createElement('dialog');
  dialog.style.cssText = 'border:0;border-radius:16px;padding:22px;max-width:min(440px,92vw);width:100%;box-shadow:0 18px 55px #0004;font:inherit;';
  dialog.innerHTML = `
    <h2 style="margin:0 0 14px">🎨 Quản lý giao diện</h2>
    <label style="display:block;margin:10px 0 6px">Theme có sẵn</label>
    <select id="themePreset" style="width:100%;padding:10px;border-radius:8px">
	  <option value="default">Mặc định</option>
	</select>
    <p style="font-size:13px;color:#64748b;margin:8px 0 14px">Theme tùy chỉnh: chọn file .css để áp dụng ngay và lưu cho lần mở sau.</p>
    <label style="display:block;margin:8px 0">Tải CSS tùy chỉnh</label>
    <input id="themeCssFile" type="file" accept=".css,text/css" style="max-width:100%" />
    <p id="themeStatus" style="font-size:13px;color:#475569;margin:12px 0"></p>
    <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:16px">
      <button type="button" id="themeReset" class="btn btn-secondary">Xóa theme lưu</button>
      <button type="button" id="themeClose" class="btn btn-primary">Đóng</button>
    </div>`;
  document.body.appendChild(dialog);

  statusEl = dialog.querySelector('#themeStatus');
  const preset = dialog.querySelector('#themePreset');
  const fileInput = dialog.querySelector('#themeCssFile');
  
  const themeIndexUrl = new URL('./css/index.json', document.baseURI);
  const themeBaseUrl = new URL('./themes/', themeIndexUrl);

  async function loadThemeCatalog() {
	  try {
		const response = await fetch(themeIndexUrl, { cache: 'no-cache' });
		if (!response.ok) {
		  throw new Error(`Không tải được index.json: HTTP ${response.status}`);
		}

		const themes = await response.json();
		if (!Array.isArray(themes)) {
		  throw new Error('Định dạng index.json không hợp lệ.');
		}

		themes.forEach((theme) => {
		  if (!theme?.id || !theme?.name || !theme?.file) return;
		  const option = document.createElement('option');
		  option.value = theme.id;
		  option.textContent = theme.name;
		  option.dataset.file = theme.file;
		  preset.appendChild(option);
		});
	  } catch (error) {
		console.error('Lỗi tải danh sách theme:', error);
		updateStatus('Không tải được danh sách theme trong /css/index.json');
	  }
	}

  


  openBtn.addEventListener('click', () => dialog.showModal());
  dialog.querySelector('#themeClose').addEventListener('click', () => dialog.close());
  preset.addEventListener('change', async () => {
  const selected = preset.selectedOptions[0];
  if (preset.value === 'default') {
    applyTheme('', 'Mặc định');
    return;
  }

  const fileName = selected?.dataset.file;
  if (!fileName) return;

  try {
    const cssUrl = new URL(encodeURIComponent(fileName), themeBaseUrl);
    const response = await fetch(cssUrl, { cache: 'no-cache' });
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: ${fileName}`);
    }

    const css = await response.text();
    applyTheme(css, selected.textContent || preset.value);
  } catch (error) {
    console.error('Lỗi tải theme CSS:', error);
    updateStatus(`Không tải được theme: ${selected?.textContent || preset.value}`);
    alert('Không tải được file CSS của theme. Kiểm tra tên file và thư mục /css/themes.');
  }
});

	await loadThemeCatalog();


  fileInput.addEventListener('change', async () => {
    const file = fileInput.files?.[0];
    if (!file) return;
    if (!file.name.toLowerCase().endsWith('.css')) {
      alert('Vui lòng chọn file .css');
      fileInput.value = '';
      return;
    }
    try {
      applyTheme(await file.text(), file.name);
      preset.value = 'custom';
    } catch (error) {
      alert('Không đọc được file CSS.');
    }
    fileInput.value = '';
  });
  dialog.querySelector('#themeReset').addEventListener('click', () => {
    localStorage.removeItem(STORAGE_KEY);
    applyTheme('', 'Mặc định', false);
    preset.value = 'default';
  });

  // Khôi phục theme ở lần mở ứng dụng tiếp theo.
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
    if (saved?.css) applyTheme(saved.css, saved.name || 'Theme đã lưu', false);
  } catch (error) {
    console.warn('Không thể khôi phục theme:', error);
  }

  return { applyTheme };
}

