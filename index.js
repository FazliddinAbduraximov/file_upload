import { createServer } from "node:http";
import { formidable } from "formidable";
import { extname, join } from "node:path";
import { access, mkdir, rename } from "node:fs/promises";
import { createReadStream } from "node:fs";

const uploadPath = join(process.cwd(), 'fileUpload', "upload");

try {
    await access(uploadPath);
} catch (error) {
    await mkdir(uploadPath, { recursive: true });
}

const server = createServer(async (req, res) => {
    if (req.method === "POST" && req.url.startsWith('/upload')) {
        const form = formidable({
            uploadDir: uploadPath,
            keepExtensions: true,
            // filter:function ({name,originalFilename,mimetype}){
            //     const isImage=mimetype && mimetype.includes('image')
            //     if(!isImage) return false;
            //     return true;
            // },
            maxFieldsSize: 3 * 1024 * 1024,
            multiples: true
        });

        form.parse(req, async (error, fields, files) => {
            if (error) {
                res.writeHead(500, { "content-type": "application/json" });
                return res.end(JSON.stringify({
                    statusCode: 500,
                    message: error.message || "form.parse qilishda xatolik yuz berdi"
                }))
            }

            const file = files.file?.[0];
            if (!file) {
                res.writeHead(404, { "content-type": "application/json" });
                return res.end(JSON.stringify({
                    statusCode: 404,
                    message: "file not fount"
                }))
            }
            const newFileName = `${Date.now()}_${file.originalFilename}`.split(" ").join("");
            const newFilePath = join(uploadPath, newFileName);
            try {
                await rename(file.filepath, newFilePath);
                res.writeHead(201, { "content-type": "application/json" });
                return res.end(JSON.stringify({
                    statusCode: 201,
                    message: "success",
                    data: newFileName
                }))
            } catch (error) {
                res.writeHead(500, { "content-type": "application/json" });
                return res.end(JSON.stringify({
                    statusCode: 500,
                    message: error.message || "Faylni saqlashda xatolik yuz berdi"
                }))
            }
        })
    }

    else if (req.method === "GET" && req.url.startsWith('/upload/')) {
        const fileName = decodeURIComponent(req.url.replace('/upload/', ""));
        const filePath = join(uploadPath, fileName);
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
                res.end(JSON.stringify({
                    statusCode: 500,
                    message: "file o‘qishda xatolik"
                }));
            }
        });
        stream.pipe(res);
    }

    else {
        res.writeHead(400, { "content-type": "application/json" });
        return res.end(JSON.stringify({
            statusCode: 400,
            message: 'url not fount'
        }))
    }
})

const PORT = 3000;
server.listen(PORT, () => { console.log('server run in port =', PORT) })