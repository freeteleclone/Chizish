/**
 * Professional All-in-One Workspace App
 * Author: PDM & Developer Master (17yo)
 */

class DrawingEngine {
    constructor() {
        this.canvas = document.getElementById('mainCanvas');
        this.ctx = this.canvas.getContext('2d');
        this.container = document.getElementById('canvasContainer');

        this.isDrawing = false;
        this.tool = 'pen';
        this.history = [];
        this.redoHistory = []; // Oldinga qaytish uchun
        this.snapshot = null; // Shakllarni chizishda vaqtinchalik holat

        this.init();
    }

    init() {
        this.setupDimensions('auto');

        // Asosiy Eventlar
        this.canvas.addEventListener('mousedown', (e) => this.start(e));
        window.addEventListener('mousemove', (e) => this.move(e));
        window.addEventListener('mouseup', () => this.stop());

        // Sensorli (Touch) ekranlar uchun (APK)
        this.canvas.addEventListener('touchstart', (e) => { e.preventDefault(); this.start(e.touches[0]); }, { passive: false });
        this.canvas.addEventListener('touchmove', (e) => { e.preventDefault(); this.move(e.touches[0]); }, { passive: false });
        this.canvas.addEventListener('touchend', () => this.stop());

        // Asboblar UI Boshqaruvi
        document.querySelectorAll('.tool-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                document.querySelectorAll('.tool-btn').forEach(b => {
                    b.classList.remove('active-tool', 'bg-blue-100', 'border-blue-500');
                });
                const target = e.currentTarget;
                target.classList.add('active-tool', 'bg-blue-100', 'border-blue-500');
                this.tool = target.getAttribute('data-tool');
            });
        });

        document.getElementById('btnClear').onclick = () => this.clear();
        document.getElementById('btnUndo').onclick = () => this.undo();
        document.getElementById('btnRedo').onclick = () => this.redo();
        document.getElementById('btnSave').onclick = () => this.save();

        document.getElementById('brushSize').oninput = (e) => {
            document.getElementById('sizeVal').innerText = e.target.value;
        };

        // Rasm yuklash
        document.getElementById('imageUpload').onchange = (e) => this.uploadImage(e);

        // O'lcham (Ratio) tanlash
        document.getElementById('canvasRatio').onchange = (e) => this.setupDimensions(e.target.value);

        // Resize oynasi o'zgarganda (faqat auto rejimida ishlaydi)
        window.addEventListener('resize', () => {
            if (document.getElementById('canvasRatio').value === 'auto') this.setupDimensions('auto');
        });

        setTimeout(() => this.saveState(), 100);
    }

    setupDimensions(ratioStr) {
        const parentW = this.container.clientWidth - 40;
        const parentH = this.container.clientHeight - 40;

        // Eski chizgilarni saqlab qolish
        let imgData = null;
        if (this.canvas.width > 0 && this.history.length > 0) {
            imgData = this.ctx.getImageData(0, 0, this.canvas.width, this.canvas.height);
        }

        if (ratioStr === 'auto') {
            this.canvas.width = parentW;
            this.canvas.height = parentH;
        } else {
            const [rW, rH] = ratioStr.split(':').map(Number);
            let calcWidth = parentW;
            let calcHeight = (parentW / rW) * rH;

            if (calcHeight > parentH) {
                calcHeight = parentH;
                calcWidth = (parentH / rH) * rW;
            }
            this.canvas.width = calcWidth;
            this.canvas.height = calcHeight;
        }

        // Fonni oq qilish
        this.ctx.fillStyle = '#ffffff';
        this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
        if (imgData) this.ctx.putImageData(imgData, 0, 0);
    }

    uploadImage(e) {
        const file = e.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = (event) => {
            const img = new Image();
            img.onload = () => {
                // Rasm tushganda o'rtaga joylash
                this.ctx.drawImage(img, 0, 0, img.width, img.height, 0, 0, this.canvas.width, this.canvas.height);
                this.saveState();
            }
            img.src = event.target.result;
        }
        reader.readAsDataURL(file);
    }

    getPos(e) {
        const rect = this.canvas.getBoundingClientRect();
        const scaleX = this.canvas.width / rect.width;
        const scaleY = this.canvas.height / rect.height;
        return {
            x: (e.clientX - rect.left) * scaleX,
            y: (e.clientY - rect.top) * scaleY
        };
    }

    start(e) {
        if (e.target !== this.canvas) return;
        this.isDrawing = true;
        this.redoHistory = []; // Yangi chizilganda redo tozalanadi
        window.app.markDirty(true);

        const pos = this.getPos(e);
        this.startX = pos.x;
        this.startY = pos.y;

        // Shakllar uchun oldingi holatni rasmga olamiz
        this.snapshot = this.ctx.getImageData(0, 0, this.canvas.width, this.canvas.height);

        this.ctx.beginPath();
        this.ctx.moveTo(this.startX, this.startY);
    }

    move(e) {
        if (!this.isDrawing) return;
        const pos = this.getPos(e);

        this.ctx.lineWidth = document.getElementById('brushSize').value;
        this.ctx.lineCap = 'round';
        this.ctx.lineJoin = 'round';
        this.ctx.strokeStyle = this.tool === 'eraser' ? '#ffffff' : document.getElementById('colorPicker').value;
        this.ctx.fillStyle = document.getElementById('colorPicker').value;

        const isFill = document.getElementById('fillShape').checked;

        if (this.tool === 'pen' || this.tool === 'eraser') {
            this.ctx.lineTo(pos.x, pos.y);
            this.ctx.stroke();
        } else {
            // Shakllarni chizish (har safar snapshotni tiklab yangisini chizamiz)
            this.ctx.putImageData(this.snapshot, 0, 0);
            this.ctx.beginPath();

            if (this.tool === 'line') {
                this.ctx.moveTo(this.startX, this.startY);
                this.ctx.lineTo(pos.x, pos.y);
                this.ctx.stroke();
            }
            else if (this.tool === 'rect') {
                const w = pos.x - this.startX;
                const h = pos.y - this.startY;
                isFill ? this.ctx.fillRect(this.startX, this.startY, w, h) : this.ctx.strokeRect(this.startX, this.startY, w, h);
            }
            else if (this.tool === 'circle') {
                const radius = Math.sqrt(Math.pow(pos.x - this.startX, 2) + Math.pow(pos.y - this.startY, 2));
                this.ctx.arc(this.startX, this.startY, radius, 0, 2 * Math.PI);
                isFill ? this.ctx.fill() : this.ctx.stroke();
            }
            else if (this.tool === 'triangle') {
                this.ctx.moveTo(this.startX, this.startY);
                this.ctx.lineTo(pos.x, pos.y);
                this.ctx.lineTo(this.startX - (pos.x - this.startX), pos.y);
                this.ctx.closePath();
                isFill ? this.ctx.fill() : this.ctx.stroke();
            }
        }
    }

    stop() {
        if (this.isDrawing) {
            this.isDrawing = false;
            if (this.tool === 'pen' || this.tool === 'eraser') this.ctx.stroke();
            this.saveState();
        }
    }

    saveState() {
        if (this.history.length > 30) this.history.shift(); // 30 ta qadamgacha saqlaydi
        this.history.push(this.canvas.toDataURL());
    }

    undo() {
        if (this.history.length > 1) {
            this.redoHistory.push(this.history.pop()); // Hozirgisini redo ga olib qo'yamiz
            this.restoreCanvas(this.history[this.history.length - 1]);
        }
    }

    redo() {
        if (this.redoHistory.length > 0) {
            const dataUrl = this.redoHistory.pop();
            this.history.push(dataUrl);
            this.restoreCanvas(dataUrl);
        }
    }

    restoreCanvas(dataUrl) {
        const img = new Image();
        img.src = dataUrl;
        img.onload = () => {
            this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
            this.ctx.drawImage(img, 0, 0);
        };
    }

    clear() {
        if (confirm("Hammasini o'chirmoqchimisiz?")) {
            this.ctx.fillStyle = '#ffffff';
            this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
            this.redoHistory = [];
            this.saveState();
        }
    }

    save() {
        const link = document.createElement('a');
        link.download = `ProWork_${new Date().getTime()}.png`;
        link.href = this.canvas.toDataURL();
        link.click();
        window.app.markDirty(false);
    }
}

class AppManager {
    constructor() {
        this.theme = 'light';
        this.hasUnsavedChanges = false;
        this.init();
    }

    init() {
        document.getElementById('themeToggle').onclick = () => this.toggleTheme();

        window.addEventListener('beforeunload', (e) => {
            if (this.hasUnsavedChanges) {
                e.preventDefault();
                e.returnValue = '';
            }
        });

        this.setupPdfEngine();
        this.setupExcelEngine();
    }

    markDirty(status) {
        this.hasUnsavedChanges = status;
    }

    toggleTheme() {
        this.theme = this.theme === 'light' ? 'dark' : 'light';
        document.body.setAttribute('data-theme', this.theme);
        const btn = document.getElementById('themeToggle');
        btn.innerHTML = this.theme === 'dark' ? '☀️ Light Mode' : '🌙 Dark Mode';
    }

    switchTab(tabName) {
        document.querySelectorAll('.tab-content').forEach(el => {
            el.classList.add('hidden');
            el.classList.remove('flex');
        });
        document.querySelectorAll('.tab-btn').forEach(el => {
            if (!el.classList.contains('bg-gradient-to-r')) { // Photoshop tugmasi fonini buzmaslik uchun
                el.classList.remove('active', 'bg-blue-500', 'text-white');
                el.classList.add('theme-btn');
            }
        });

        const activeTab = document.getElementById(`${tabName}Tab`);
        activeTab.classList.remove('hidden');
        if (tabName !== 'photo') activeTab.classList.add('flex'); // iframe uchun flex kerak emas

        const activeBtn = event ? event.currentTarget : document.querySelector('.tab-btn');
        if (!activeBtn.classList.contains('bg-gradient-to-r')) {
            activeBtn.classList.add('active');
            activeBtn.classList.remove('theme-btn');
        }
    }

    // PDF.js YORDAMIDA HAKIKIY RENDERING
    setupPdfEngine() {
        const upload = document.getElementById('pdfUpload');
        upload.addEventListener('change', async (e) => {
            if (e.target.files.length > 0) {
                const file = e.target.files[0];
                const fileURL = URL.createObjectURL(file);
                document.getElementById('pdfStatus').innerText = `Yuklanmoqda: ${file.name}...`;

                try {
                    const pdfDoc = await pdfjsLib.getDocument(fileURL).promise;
                    const viewer = document.getElementById('pdfViewer');
                    viewer.innerHTML = ''; // Eski narsalarni tozalash

                    document.getElementById('pdfStatus').innerHTML = `
                        <span class="text-green-500 font-bold">Muvaffaqiyatli yuklandi!</span> O'qish uchun tayyor (Jami ${pdfDoc.numPages} sahifa).
                    `;

                    // Har bir sahifani chizish (limit 10 ta qilib qo'yamiz qotmasligi uchun, klientga yetarli)
                    const limit = Math.min(pdfDoc.numPages, 10);
                    for (let i = 1; i <= limit; i++) {
                        const page = await pdfDoc.getPage(i);
                        const scale = 1.5;
                        const viewport = page.getViewport({ scale });

                        const canvas = document.createElement('canvas');
                        const ctx = canvas.getContext('2d');
                        canvas.height = viewport.height;
                        canvas.width = viewport.width;
                        canvas.className = "shadow-lg border mb-4 bg-white";

                        viewer.appendChild(canvas);

                        await page.render({ canvasContext: ctx, viewport: viewport }).promise;
                    }
                    if (pdfDoc.numPages > 10) {
                        const p = document.createElement('p');
                        p.innerText = "(Qolgan sahifalar xotira tejamkorligi uchun yashirildi)";
                        viewer.appendChild(p);
                    }
                } catch (error) {
                    document.getElementById('pdfStatus').innerHTML = `<span class="text-red-500">Xatolik: ${error.message}</span>`;
                }
            }
        });
    }

    setupExcelEngine() {
        const upload = document.getElementById('excelUpload');
        upload.addEventListener('change', (e) => {
            if (e.target.files.length > 0) {
                const file = e.target.files[0];
                const reader = new FileReader();
                reader.onload = (evt) => {
                    const data = evt.target.result;
                    const workbook = XLSX.read(data, { type: 'binary' });
                    const firstSheetName = workbook.SheetNames[0];
                    const worksheet = workbook.Sheets[firstSheetName];

                    const htmlTable = XLSX.utils.sheet_to_html(worksheet, { id: 'data-table' });
                    const container = document.getElementById('excelTableContainer');
                    container.innerHTML = htmlTable;

                    const table = container.querySelector('table');
                    table.className = "min-w-full divide-y divide-gray-200 text-left border-collapse bg-white";
                    table.querySelectorAll('td, th').forEach(cell => {
                        cell.className = "px-4 py-2 border whitespace-nowrap text-sm text-gray-800";
                    });
                };
                reader.readAsBinaryString(file);
            }
        });
    }
}

window.onload = () => {
    window.app = new AppManager();
    window.drawingApp = new DrawingEngine();
};