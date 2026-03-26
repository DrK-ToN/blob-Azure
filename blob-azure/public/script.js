const fileInput = document.getElementById('fileInput');
const uploadBtn = document.getElementById('uploadBtn');
const refreshBtn = document.getElementById('refreshBtn');
const refreshLogsBtn = document.getElementById('refreshLogsBtn');
const fileList = document.getElementById('fileList');
const logsList = document.getElementById('logsList');

// Formatar ação para display
function formatAction(action) {
    const actions = {
        UPLOAD: 'UPLOAD',
        DOWNLOAD: 'DOWNLOAD',
        DELETE: 'DELETE',
    };
    return actions[action] || action;
}

// Formatar timestamp
function formatTimestamp(timestamp) {
    const date = new Date(timestamp);
    return date.toLocaleString('pt-BR', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
    });
}

// Carregar logs
async function loadLogs() {
    logsList.innerHTML = '<div class="empty-state">Buscando logs...</div>';
    try {
        const res = await fetch('/logs');
        const logs = await res.json();

        if (logs.length === 0) {
            logsList.innerHTML =
                '<div class="empty-state">Nenhum log registrado ainda.</div>';
            return;
        }

        logsList.innerHTML = logs
            .map(
                (log) => `
            <div class="log-item">
                <div style="flex: 0 0 auto;">
                    <span class="log-action ${log.action.toLowerCase()}">
                        ${formatAction(log.action)}
                    </span>
                </div>
                <div class="log-info">
                    <div class="log-file">📄 ${log.fileName}</div>
                    <div class="log-details">${log.details}</div>
                </div>
                <div style="flex: 0 0 auto; text-align: right;">
                    <div class="log-status ${log.status}">
                        ${log.status.toUpperCase()}
                    </div>
                    <div class="log-timestamp">${formatTimestamp(log.timestamp)}</div>
                </div>
            </div>
        `,
            )
            .join('');
    } catch (err) {
        logsList.innerHTML =
            '<div class="empty-state" style="color: red;">Erro ao carregar logs.</div>';
        console.error('Erro ao carregar logs:', err);
    }
}

// Carregar a lista de imagens
async function loadFiles() {
    fileList.innerHTML = '<div class="empty-state">Buscando arquivos...</div>';
    try {
        const res = await fetch('/files');
        const files = await res.json();

        if (files.length === 0) {
            fileList.innerHTML =
                '<div class="empty-state">Nenhum arquivo no storage.</div>';
            return;
        }

        fileList.innerHTML = files
            .map(
                (name) => `
            <div class="file-item">
        <div class="file-info">
            <img src="/download/${name}" class="thumb" alt="Preview">
            <span>${name}</span>
        </div>
        <div class="actions">
            <a href="/download/${name}" download="${name}" class="btn-action btn-download">
                <span>⬇️</span> Download
            </a>
            
            <button class="btn-action btn-delete" onclick="deleteFile('${name}')">
                <span>🗑️</span> Excluir
            </button>
        </div>
    </div>
        `,
            )
            .join('');
    } catch (err) {
        fileList.innerHTML =
            '<div class="empty-state" style="color: red;">Erro ao carregar lista.</div>';
    }
}

// Fazer o upload das imagens
async function uploadFile() {
    if (fileInput.files.length === 0) return alert('Selecione um arquivo!');

    const formData = new FormData();
    formData.append('image', fileInput.files[0]);

    uploadBtn.innerText = 'Enviando...';
    uploadBtn.disabled = true;

    try {
        const response = await fetch('/upload', {
            method: 'POST',
            body: formData,
        });
        if (response.ok) {
            fileInput.value = '';
            alert('Upload concluído!');
            loadFiles();
            loadLogs(); // Atualizar logs após upload
        }
    } catch (err) {
        alert('Erro técnico no upload.');
    } finally {
        uploadBtn.innerText = 'Fazer Upload';
        uploadBtn.disabled = false;
    }
}

// Deletar Imagens
async function deleteFile(name) {
    if (!confirm(`Tem certeza que deseja excluir "${name}"?`)) return;

    try {
        const response = await fetch(`/files/${name}`, { method: 'DELETE' });
        if (response.ok) {
            alert('Excluído com sucesso!');
            loadFiles(); // Atualiza a lista automaticamente
            loadLogs(); // Atualizar logs após delete
        }
    } catch (err) {
        alert('Erro ao tentar excluir.');
    }
}

// Event Listeners
uploadBtn.addEventListener('click', uploadFile);
refreshBtn.addEventListener('click', loadFiles);
refreshLogsBtn.addEventListener('click', loadLogs);

// Inicialização
document.addEventListener('DOMContentLoaded', () => {
    loadFiles();
    loadLogs();
});
