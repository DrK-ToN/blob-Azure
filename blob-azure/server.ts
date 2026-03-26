import express from 'express';
import multer from 'multer';
import { BlobServiceClient } from '@azure/storage-blob';
import { TableClient, type TableEntity } from '@azure/data-tables';
import dotenv from 'dotenv';
import path from 'path';

dotenv.config();

const app = express();
const upload = multer({ storage: multer.memoryStorage() });

const AZURE_STORAGE_CONNECTION_STRING =
    process.env.AZURE_STORAGE_CONNECTION_STRING || '';
const CONTAINER_NAME = 'imagemz';
const TABLE_NAME = 'imagemLogs';

// Blob Storage Client
const blobServiceClient = BlobServiceClient.fromConnectionString(
    AZURE_STORAGE_CONNECTION_STRING,
);
const containerClient = blobServiceClient.getContainerClient(CONTAINER_NAME);

// Table Storage Client
const tableClient = TableClient.fromConnectionString(
    AZURE_STORAGE_CONNECTION_STRING,
    TABLE_NAME,
);

// Inicializar tabela
async function initializeTable() {
    try {
        await tableClient.createTable();
        console.log(`Tabela "${TABLE_NAME}" criada ou já existe.`);
    } catch (err: any) {
        if (err.code !== 'TableAlreadyExists') {
            console.error('Erro ao criar tabela:', err);
        }
    }
}

// Registrar log de ação
async function logAction(
    action: string,
    fileName: string,
    status: 'sucesso' | 'erro',
    details: string = '',
) {
    try {
        const timestamp = new Date().toISOString();
        const dateKey = new Date().toISOString().split('T')[0];
        const entity: TableEntity = {
            partitionKey: dateKey || 'unknown', // Agrupado por data
            rowKey: `${timestamp}-${Math.random().toString(36).substr(2, 9)}`, // Timestamp + ID único
            action,
            fileName,
            status,
            details,
            timestamp,
        };
        await tableClient.createEntity(entity);
    } catch (err) {
        console.error('Erro ao registrar log:', err);
    }
}

// Inicializar tabela ao iniciar o servidor
initializeTable();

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
        await logAction(
            'UPLOAD',
            blobName,
            'sucesso',
            `Tamanho: ${req.file.size} bytes`,
        );

        res.send({ message: 'Upload realizado com sucesso!', file: blobName });
    } catch (err) {
        console.error('Erro no upload:', err);
        await logAction(
            'UPLOAD',
            req.file?.originalname || 'desconhecido',
            'erro',
            String(err),
        );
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

        await logAction(
            'DOWNLOAD',
            blobName,
            'sucesso',
            `Tamanho: ${properties.contentLength} bytes`,
        );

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
        await logAction('DOWNLOAD', req.params.name, 'erro', String(err));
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
        await logAction('DELETE', blobName, 'sucesso', 'Arquivo deletado');

        res.send({ message: 'Arquivo excluído com sucesso!' });
    } catch (err) {
        console.error('Erro ao excluir:', err);
        await logAction('DELETE', req.params.name, 'erro', String(err));
        res.status(500).send('Erro ao excluir o arquivo.');
    }
});

// 5. Recuperar logs
app.get('/logs', async (req, res) => {
    try {
        const logs: any[] = [];
        const entities = tableClient.listEntities();

        for await (const entity of entities) {
            logs.push(entity);
        }

        // Ordenar por timestamp descending (mais recentes primeiro)
        logs.sort(
            (a, b) =>
                new Date(b.timestamp).getTime() -
                new Date(a.timestamp).getTime(),
        );

        res.json(logs);
    } catch (err) {
        console.error('Erro ao recuperar logs:', err);
        res.status(500).send('Erro ao recuperar logs');
    }
});

app.listen(3000, () =>
    console.log('Servidor rodando em http://localhost:3000'),
);
