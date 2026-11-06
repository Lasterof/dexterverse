const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

const HEADERS = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36",
    "Referer": "https://cinemar.cc/",
    "Accept": "application/json, text/plain, */*",
};

async function getIframe(pageUrl) {
    const res = await fetch(pageUrl, {
        headers: { "User-Agent": HEADERS["User-Agent"] }
    });
    const html = await res.text();
    const match = html.match(/<iframe[^>]*src=["']([^"']+)["']/);
    if (!match) throw new Error("Iframe не найден на странице HDRezka");
    return match[1];
}

async function getPlaylist(iframeUrl) {
    const res = await fetch(iframeUrl, {
        headers: {
            "User-Agent": HEADERS["User-Agent"],
            "Referer": "https://lv.hdrezka.inc/"
        }
    });
    const html = await res.text();
    const match = html.match(/Cinemar\(([\s\S]*?)\)\s*;?\s*<\/script>/);
    if (!match) throw new Error("Конфигурация Cinemar не найдена");
    const config = JSON.parse(match[1]);
    const fileStr = config.file;

    const t = fileStr.substr(2);
    const dm = t.substr(0, 2);
    const _ml = Math.pow(2, 5);

    function slice(str) {
        return str.split(String.fromCharCode(dm)).map(function(item) {
            const e = parseInt(item.slice(-1));
            return item.length > _ml ? item.substr(2 * e, item.length - 3 * e - 1) + item.substr(0, e) : item;
        }).join("");
    }

    let val = slice(t.substr(2));
    const padding = val.length % 4;
    if (padding) val += "=".repeat(4 - padding);

    val = atob(val);
    val = escape(val);
    val = decodeURIComponent(val);
    return JSON.parse(val);
}

async function getStreamUrl(dubData) {
    const res = await fetch("https://cinemar.cc/api/playlist/load", {
        method: "POST",
        headers: {
            ...HEADERS,
            "Content-Type": "application/json"
        },
        body: JSON.stringify(dubData)
    });
    const data = await res.json();
    const masterUrl = data.file;
    const baseUrl = masterUrl.substring(0, masterUrl.lastIndexOf("/"));
    return `${baseUrl}/1080.mp4:hls:manifest.m3u8`;
}

function runFFmpeg(streamUrl, outputPath, audioOnly = false) {
    return new Promise((resolve, reject) => {
        const headersStr = `Referer: https://cinemar.cc/\r\nUser-Agent: ${HEADERS["User-Agent"]}\r\n`;
        const args = [
            "-headers", headersStr,
            "-i", streamUrl,
        ];

        if (audioOnly) {
            args.push("-vn", "-c:a", "copy");
        } else {
            args.push("-c", "copy");
        }

        args.push(outputPath, "-y");

        console.log(`[FFmpeg] Скачивание: ${path.basename(outputPath)}...`);

        const proc = spawn("ffmpeg", args, { stdio: ["ignore", "ignore", "pipe"] });
        
        let lastError = "";
        proc.stderr.on("data", (data) => {
            const str = data.toString();
            lastError = str;
            const timeMatch = str.match(/time=(\d{2}:\d{2}:\d{2}\.\d+)/);
            const speedMatch = str.match(/speed=\s*([\d\.]+x)/);
            if (timeMatch) {
                process.stdout.write(`\r-> Прогресс: ${timeMatch[1]} (скорость: ${speedMatch ? speedMatch[1] : '...'})   `);
            }
        });

        proc.on("close", (code) => {
            console.log("");
            if (code === 0) {
                console.log(`[OK] Успешно скачано: ${outputPath}`);
                resolve(outputPath);
            } else {
                reject(new Error(`FFmpeg завершился с кодом ${code}. ${lastError}`));
            }
        });

        proc.on("error", (err) => {
            reject(err);
        });
    });
}

async function main() {
    const args = process.argv.slice(2);
    let targetSeason = 1;
    let targetEpisode = null;
    let audioOnly = false;
    let outDir = path.join(process.env.USERPROFILE || "C:\\Users\\sultr", "Downloads", "Dexter_TVShows");

    for (let i = 0; i < args.length; i++) {
        if (args[i] === "--season" || args[i] === "-s") targetSeason = parseInt(args[++i]);
        else if (args[i] === "--ep" || args[i] === "-e") targetEpisode = parseInt(args[++i]);
        else if (args[i] === "--audio-only" || args[i] === "-a") audioOnly = true;
        else if (args[i] === "--out" || args[i] === "-o") outDir = args[++i];
    }

    console.log("=========================================");
    console.log("   DEXTER TVSHOWS DUB AUTO-DOWNLOADER    ");
    console.log("=========================================");
    console.log(`Сезон: ${targetSeason}`);
    console.log(`Серия: ${targetEpisode ? targetEpisode : "Все серии сезона"}`);
    console.log(`Режим: ${audioOnly ? "Только аудиодорожка (.m4a)" : "Полное видео 1080p (.mp4)"}`);
    console.log(`Папка назначения: ${outDir}`);
    console.log("-----------------------------------------");

    if (!fs.existsSync(outDir)) {
        fs.mkdirSync(outDir, { recursive: true });
    }

    console.log("[1/3] Подключение к HDRezka...");
    const iframe = await getIframe("https://lv.hdrezka.inc/serialy/6979-dekster.html");

    console.log("[2/3] Расшифровка плейлиста всех сезонов и озвучек...");
    const playlist = await getPlaylist(iframe);

    const seasonData = playlist[targetSeason - 1];
    if (!seasonData) {
        console.error(`Сезон ${targetSeason} не найден в плейлисте!`);
        return;
    }

    console.log(`Найдено серий в сезоне ${targetSeason}: ${seasonData.folder.length}`);

    let episodesToDownload = seasonData.folder;
    if (targetEpisode) {
        episodesToDownload = episodesToDownload.filter((_, idx) => (idx + 1) === targetEpisode);
    }

    console.log(`[3/3] Начинаем скачивание (всего серий: ${episodesToDownload.length})...\n`);

    for (const ep of episodesToDownload) {
        const epIndex = seasonData.folder.indexOf(ep) + 1;
        const tvshows = ep.folder.find(d => d.title.toLowerCase().includes("tvshows"));
        if (!tvshows) {
            console.warn(`[!] Озвучка TVShows не найдена для ${ep.title}! Пропускаем.`);
            continue;
        }

        const ext = audioOnly ? "m4a" : "mp4";
        const fileName = `Dexter_S${String(targetSeason).padStart(2, "0")}E${String(epIndex).padStart(2, "0")}_TVShows.${ext}`;
        const filePath = path.join(outDir, fileName);

        if (fs.existsSync(filePath)) {
            console.log(`[SKIP] Файл уже существует: ${fileName}`);
            continue;
        }

        console.log(`>>> Получение 1080p ссылки для: ${ep.title} [TVShows]...`);
        const streamUrl = await getStreamUrl(tvshows.data);
        await runFFmpeg(streamUrl, filePath, audioOnly);
    }

    console.log("\n=========================================");
    console.log("   ВСЕ ВЫБРАННЫЕ СЕРИИ УСПЕШНО СКАЧАНЫ!  ");
    console.log(`   Папка: ${outDir}`);
    console.log("=========================================");
}

main().catch(console.error);
