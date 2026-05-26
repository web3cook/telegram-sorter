# Telegram Sorter

A Chrome extension that scans your Telegram Web chats and exports contacts, groups, and channels to an Excel file. This works on Telegram web[Telegram web](https://www.web.telegram.org/k/)

## What it collects

**Contacts sheet**
| Column | Description |
|---|---|
| Name | Display name |
| Telegram ID | @username or phone number |
| Bio | Full bio text |
| Socials | URLs extracted from bio |
| Common Groups | *(reserved for future use)* |

**Groups sheet**
| Column | Description |
|---|---|
| Name | Group name |
| Joining Link | `t.me/` invite link if present |
| Members | Member count text (e.g. "1,234 members") |
| Description | Group description |

**Channels sheet**
| Column | Description |
|---|---|
| Name | Channel name |
| Subscribers | Subscriber count text (e.g. "5,678 subscribers") |
| Joining Link | `t.me/` invite link if present |
| Description | Channel description |

## Installation

1. **Download or clone this repo**
   ```
   git clone https://github.com/yourname/telegram-sorter
   ```

2. **Open Chrome extensions page**
   Navigate to `chrome://extensions`

3. **Enable Developer Mode**
   Toggle the switch in the top-right corner

4. **Load unpacked**
   Click "Load unpacked" and select the `telegram_sorter` folder

5. The extension icon appears in your toolbar. Pin it for easy access.

## Usage

1. Open [Telegram Web](https://web.telegram.org/k/) in a Chrome tab and log in
2. Click the Telegram Sorter icon in the toolbar — a side panel opens
3. The panel automatically checks if Telegram is open and logged in
4. Click **Start** to begin scraping
5. The extension will scroll through your chat list and open each chat to collect data
6. Live progress is shown in the side panel
7. Click **Stop** at any time to halt — then click **Export to Excel** to download the `.xlsx` file
8. When scraping completes naturally, **Export to Excel** appears automatically

## Notes

- **Do not interact with the Telegram tab while scanning** — the extension is clicking through chats automatically
- Scan time depends on the number of chats (~1–2 seconds per chat)
- Contacts with no username will show their phone number in the Telegram ID column
- Forum groups (multi-topic groups) are saved with name and member count only
- If a chat fails to load it is skipped and the scraper continues

## Keeping selectors up to date

Telegram Web may update its DOM structure. Key selectors used in `content.js`:

| What | Selector |
|---|---|
| Chat list | `.chatlist.virtual-chatlist` |
| Chat title row | `.row-row.row-title-row.dialog-title` |
| Chat header bottom | `.chat-info .content .bottom` |
| Sidebar title | `.sidebar-header__title` |
| Profile panel | `.profile-content` |
| Profile rows | `.row-title` |
| Contact info sections | `.sidebar-left-section-content > div` |

## Privacy

All data stays on your machine. The extension makes no external network requests. Nothing is sent to any server.

## License

MIT
