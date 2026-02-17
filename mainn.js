import { formidable } from 'formidable';
import { join, extname } from 'node:path';
import { access, mkdir, rename } from 'node:fs/promises';
import { createServer } from 'node:http';
import { createReadStream } from 'node:fs';


const folderPath = join(process.cwd(), 'apload');
try {
    await access(folderPath);
} catch (error) {
    await mkdir(folderPath, { recursive: true });
}

const server = createServer(async (req, res) => {
    if (req.method === 'POST' && req.url.startsWith('/upload')) {
        const form = formidable({
            uploadDir: folderPath,
            keepExtensions: true,
            // filter:function ({name,originalFilename,mimetype}){
            //     const isImage=mimetype && mimetype.includes('image');
            //     if(!isImage){
            //         return false;
            //     }
            //     return true;
            // },
            maxFieldsSize: 5 * 1024 * 1024,
            multiples: false
        })

        form.parse(req, async (error, fields, files) => {
            if (error) {
                res.writeHead(500, { "content-type": "application/json" });
                return res.end(JSON.stringify({
                    statusCode: 500,
                    error: {
                        message: error.message
                    }
                }))
            }

            const file = files.file?.[0];
            if (!file) {
                res.writeHead(400, { "content-type": "application/json" });
                return res.end(JSON.stringify({
                    statusCode: 400,
                    message: "Faqat rasm formatidagi fayllar qabul qilinadi!"
                }));
            }

            const newFileName = `${Date.now()}_${file.originalFilename}`.split(' ').join('');
            const newPath = join(folderPath, newFileName);
            try {
                await rename(file.filepath, newPath);
                res.writeHead(201, { "content-type": "application/json" });
                return res.end(JSON.stringify({
                    statusCode: 201,
                    message: "Fayl muvaffaqiyatli saqlandi",
                    data: { newFileName }
                }));
            } catch (error) {
                res.writeHead(500, { "content-type": "application/json" });
                res.end(JSON.stringify({
                    statusCode: 500,
                    message: "Faylni saqlashda xatolik yuz berdi"
                }))
            }

        })


    }
    else if (req.method === 'GET' && req.url.startsWith('/upload')) {
        const fileName = decodeURIComponent(req.url.replace("/upload/", ""))
        const filePath = join(folderPath, fileName);
        try {
            await access(filePath)
        } catch (error) {
            res.writeHead(404, { "content-type": "application/json" });
            return res.end(JSON.stringify({
                statusCode: 404,
                message: "file not fount"
            }))
        }

        const mimeTypes = {
            '.jpg': 'image/jpeg',
            '.jpeg': 'image/jpeg',
            '.png': 'image/png',
            '.pdf': 'application/pdf',
            '.txt': 'text/plain',
            '.zip': 'application/zip',
            '.mp4': 'video/mp4',
            '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
            '.json': 'application/json',
            '.mp3': 'audio/mpeg'
        };

        const ext = extname(fileName).toLowerCase();
        const contentType = mimeTypes[ext] || 'application/octet-stream';
        res.writeHead(200, { "content-type": contentType });
        const stream = createReadStream(filePath);
        stream.on("error", () => {
            if (!res.headersSent) {
                res.writeHead(500, { "content-type": "application/json" });
            }
            res.end(JSON.stringify({
                statusCode: 500,
                message: "file read error"
            }));
        });
        stream.pipe(res);

    }
    else {
        res.writeHead(404, { "content-type": "application/json" })
        return res.end(JSON.stringify({
            statusCode: 404,
            message: "Url not fount"
        }))
    }
})


const PORT = 3000;
server.listen(PORT, () => { console.log('Server run in port=', PORT) })
