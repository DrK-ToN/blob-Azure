const fileInput = document.getElementById('fileInput');
const uploadBtn = document.getElementById('uploadBtn');
const refreshBtn = document.getElementById('refreshBtn');
const fileList = document.getElementById('fileList');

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
        }
    } catch (err) {
        alert('Erro ao tentar excluir.');
    }
}

// Event Listeners
uploadBtn.addEventListener('click', uploadFile);
refreshBtn.addEventListener('click', loadFiles);

// Inicialização
document.addEventListener('DOMContentLoaded', loadFiles);
