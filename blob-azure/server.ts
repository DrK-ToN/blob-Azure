import express from 'express';
import multer from 'multer';
import { BlobServiceClient } from '@azure/storage-blob';
import dotenv from 'dotenv';
import path from 'path';

dotenv.config();

const app = express();
const upload = multer({ storage: multer.memoryStorage() });

const AZURE_STORAGE_CONNECTION_STRING =
    process.env.AZURE_STORAGE_CONNECTION_STRING || '';
const CONTAINER_NAME = 'imagens';

const blobServiceClient = BlobServiceClient.fromConnectionString(
    AZURE_STORAGE_CONNECTION_STRING,
);
const containerClient = blobServiceClient.getContainerClient(CONTAINER_NAME);

app.use(express.static('public'));

// 1. Listar imagens
app.get('/files', async (req, res) => {
    const blobs = [];
    for await (const blob of containerClient.listBlobsFlat()) {
        blobs.push(blob.name);
    }
    res.json(blobs);
});

// 2. Upload da imagem
app.post('/upload', upload.single('image'), async (req, res) => {
    try {
        if (!req.file) return res.status(400).send('Nenhum arquivo enviado.');

        const blobName = `${Date.now()}-${req.file.originalname}`;
        const blockBlobClient = containerClient.getBlockBlobClient(blobName);

        console.log(`Iniciando upload do arquivo: ${blobName}...`);

        await blockBlobClient.uploadData(req.file.buffer);

        res.send({ message: 'Upload realizado com sucesso!', file: blobName });
    } catch (err) {
        console.error('Erro no upload:', err);
        res.status(500).send('Erro interno no upload');
    }
});

// 3. Download da imagem
app.get('/download/:name', async (req, res) => {
    try {
        const blobName = req.params.name;
        const blockBlobClient = containerClient.getBlockBlobClient(blobName);

        const properties = await blockBlobClient.getProperties();
        const downloadBlockBlobResponse = await blockBlobClient.download(0);

        res.setHeader(
            'Content-Type',
            properties.contentType || 'application/octet-stream',
        );

        // MUDANÇA AQUI: de 'inline' para 'attachment'
        // Isso força o navegador a baixar o arquivo em vez de exibir
        res.setHeader(
            'Content-Disposition',
            `attachment; filename="${blobName}"`,
        );

        downloadBlockBlobResponse.readableStreamBody?.pipe(res);
    } catch (err) {
        res.status(404).send('Arquivo não encontrado');
    }
});

// 4. Excluir imagem
app.delete('/files/:name', async (req, res) => {
    try {
        const blobName = req.params.name;
        const blockBlobClient = containerClient.getBlockBlobClient(blobName);

        console.log(`Solicitando exclusão de: ${blobName}`);

        await blockBlobClient.delete();

        res.send({ message: 'Arquivo excluído com sucesso!' });
    } catch (err) {
        console.error('Erro ao excluir:', err);
        res.status(500).send('Erro ao excluir o arquivo.');
    }
});

app.listen(3000, () =>
    console.log('Servidor rodando em http://localhost:3000'),
);
