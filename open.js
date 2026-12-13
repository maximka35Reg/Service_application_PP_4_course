const fs = require('fs');
const robot = require('robotjs');
const { promisify } = require('util');
const { execFile } = require('child_process');
const { hotk, KeyCode, Mod } = require('@hotk/core');

const execFileAsync = promisify(execFile);
let isRunning = false;

const manager = hotk();
manager.register([Mod.Control, Mod.Alt], KeyCode.KeyA);

manager.init(async (event) => {
    if (event.eventType !== 0 || isRunning) return;

    try {
        isRunning = true;

        console.log('Горячая клавиша нажата!');
        await main();
    }
    catch (error) {
        console.log('Ошибка запуска: ' + error.message);
    }
    finally {
        isRunning = false;
    }
}, false);


async function main() {
    const url = await getUrl();
    if (!url || !isValidUrl(url)) {
        console.log('URL-адрес не найден');
        return;
    }

    const browsers = await findBrowsers();

    if (browsers.length > 0) {
        for (const browser of browsers) {
            openBrowser(browser, url);
        }
    }
    else console.log('Исполняемые файлы браузеров не обнаружены');   
}

async function findBrowsers () {
    try
    {
        const { stdout } = await execFileAsync('reg' , ['query', 'HKLM\\SOFTWARE\\Clients\\StartMenuInternet', '/s']); 
    
        const browsers = [];
        const lines = stdout.split(/\r?\n/);
        let browserName;
        let browserPath;

        for (const line of lines) {
            if (line.trim().endsWith('\\Capabilities')) {
                const parts = line.trim().split('\\');
                browserName = parts[parts.length - 2];
            }

            if (line.includes('ApplicationIcon')) {
                const temp = line.trim().split('REG_SZ')[1];
                if (!temp) continue;

                browserPath = temp.trim().replace(/,\d+$/, '');

                if (browserPath && fs.existsSync(browserPath) && !browsers.some(browser => browser.path === browserPath))
                    browsers.push({
                        name: browserName,
                        path: browserPath
                    });
            }
        }
        console.log('Найдено браузеров:', browsers.length);

        return browsers;
    }
    catch (error) {
        console.log('Ошибка запуска: ' + error.message);
        return [];
    }      
}

function openBrowser(browser, url) {
    execFile(browser.path , [url], (error) => {
        if (error) {
            console.log('Ошибка запуска ' + browser.name + ': ' + error.message);
            return;
        }      
        
        console.log('Успешный запуск ' + browser.name + ': адрес ' + url + ' открыт');
    });
}

function sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

async function getUrl() {
    robot.setKeyboardDelay(50);

    await sleep(500);

    console.log('Получение URL...');
    robot.keyTap('l', ['control']);
    await sleep(500);

    robot.keyTap('c', ['control']);
    await sleep(500);

    const clipboard = await getClipboardText();
    if (clipboard) {
        console.log('Содержимое буфера обмена:', JSON.stringify(clipboard));
        return clipboard;
    }
    else {
        console.log('Буфер обмена пуст');
        return null;
    }
}

function isValidUrl(text) {
    try {
        const url = new URL(text);
        return url.protocol === 'http:' || url.protocol === 'https:';
    }
    catch {
        return false;
    }
}

async function getClipboardText() {
    try {
        const { stdout } = await execFileAsync('powershell', ['-NoProfile', '-Command', '[Console]::OutputEncoding = [System.Text.Encoding]::UTF8; Get-Clipboard -Raw'], { encoding: 'utf8' });
        return stdout.trim();
    }
    catch (error) {
        console.log('Ошибка чтения буфера обмена: ' + error.message);
        return null;
    } 
}