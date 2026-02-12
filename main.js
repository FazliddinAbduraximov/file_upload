import { createServer } from 'node:http';
import { formidable } from 'formidable';
import { access, mkdir, rename } from "node:fs/promises";
import { createReadStream } from "node:fs";
import { extname, join } from 'node:path';

const uploadPath = join(process.cwd(), "upload");
try {
    await access(uploadPath);
} catch (error) {
    await mkdir(uploadPath, { recursive: true });
};

const server = createServer(async (req, res) => {
    if (req.method === "POST" && req.url.startsWith('/upload')) {
        const form = formidable({
            uploadDir: uploadPath,  //// bu option vazifasi fiyl yuborilganda qayerga saqlashin korsatadi
            keepExtensions: true,   //// bu optionni vazifasi faylni filr kengatmasini (yani .jpg, .pdf, .docx) saqlab qoladi agar false bolsa kengaytmani tashlab yuboradi
            // filter: function ({ name, originalFilename, mimetype }) {        ///// agar filni aynam qandaydur turdagi filni qabul qilishini boshqarish kerak bolsa filterdan foydalanish mumkun
            //     const isImage = mimetype && mimetype.includes('image')
            //     if (!isImage) {
            //         return false;
            //     }
            //     return true;
            // },   
            maxFieldsSize: 50 * 1024 * 1024,  //// file hajmini cheklaydi
            multiples: false,      //// birdaniga nechta fiyl yuborish mumkunligi false holda bitta true holda birnechta qabul qiladi
        });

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

            const newFileName = `${Date.now()}_${file.originalFilename}`.split(" ").join("");
            const newPath = join(uploadPath, newFileName);
            try {
                await rename(file.filepath, newPath);
                res.writeHead(200, { "content-type": "application/json" });
                return res.end(JSON.stringify({
                    statusCode: 200,
                    message: "Fayl muvaffaqiyatli saqlandi",
                    data: { newFileName }
                }));
            } catch (error) {
                res.writeHead(500, { "content-type": "application/json" });
                return res.end(JSON.stringify({
                    statusCode: 500,
                    message: "Faylni saqlashda xatolik yuz berdi"
                }));
            }
        })
    }

    else if (req.method === "GET" && req.url.startsWith('/file/')) {
        const fileName = decodeURIComponent(req.url.replace('/file/', ''));
        const filePath = join(uploadPath, fileName);
        if (!access(filePath)) {
            res.writeHead(404, { "content-type": "application/json" });
            res.end(JSON.stringify({
                statusCode: 404,
                message: "file not fount"
            }))
        }
        try {
            await access(filePath)
        } catch (error) {
            res.writeHead(404, { "content-type": "application/json" });
            res.end(JSON.stringify({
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
        const ext=extname(fileName).toLowerCase();
        const contentType=mimeTypes[ext] || 'application/octect-stream';
        res.writeHead(200, {"content-type":contentType});
        const stream=createReadStream(filePath);
        stream.pipe(res);

    }

    else {
        res.writeHead(404, { "content-type": "application/json" });
        return res.end(JSON.stringify({
            message: 'Path not fount'
        }))
    }
});

const PORT = 3000;
server.listen(PORT, () => { console.log("Server running on port = ", PORT) })