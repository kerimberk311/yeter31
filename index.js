require('dotenv').config();
const { Client, GatewayIntentBits, REST, Routes } = require('discord.js');
const express = require('express');
const path = require('path');

const app = express();
const port = process.env.PORT || 3000;

// --- BOT AYARLARI ---
const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildVoiceStates,
        GatewayIntentBits.GuildMembers
    ]
});

// SAKIN BURAYA KENDİ TOKENİNİ YAZMA! 
// Değerleri Render panelindeki "Environment Variables" kısmından çekecek.
const { TOKEN, CLIENT_ID, GUILD_ID, YETKILI_ROL_ID, HEDEF_KISI_ID } = process.env;

const commands = [
    {
        name: 'firlat',
        description: 'Özel kişiyi sesten fırlatır.',
        options: [{ name: 'kullanici', type: 6, description: 'Hedef kişi', required: true }]
    },
    {
        name: 'sustur',
        description: 'Özel kişiyi seste susturur.',
        options: [
            { name: 'kullanici', type: 6, description: 'Hedef kişi', required: true },
            { name: 'durum', type: 5, description: 'Susturulsun mu?', required: true }
        ]
    },
    {
        name: 'ses-kilitle',
        description: 'Özel kişinin kanallara girişini yasaklar.',
        options: [{ name: 'durum', type: 5, description: 'Kilit aktif mi?', required: true }]
    }
];

// --- WEB PANEL ---
app.set('view engine', 'ejs');
app.set('views', path.resolve(__dirname, 'views'));

app.get('/', async (req, res) => {
    try {
        const guild = client.guilds.cache.get(GUILD_ID);
        const hedef = guild ? await guild.members.fetch(HEDEF_KISI_ID).catch(() => null) : null;
        res.render('index', {
            botTag: client.user ? client.user.tag : "Bağlanıyor...",
            botStatus: client.user ? "Aktif" : "Başlatılıyor",
            hedefIsim: hedef ? hedef.user.tag : "Hedef Bulunamadı",
            hedefSesteMi: hedef?.voice.channel ? "Seste ✅" : "Seste Değil ❌"
        });
    } catch (e) {
        res.status(500).send("Panel Hatası: Bilgiler çekilemedi.");
    }
});

// --- KOMUT MANTIĞI ---
client.on('interactionCreate', async interaction => {
    if (!interaction.isChatInputCommand()) return;
    if (!interaction.member.roles.cache.has(YETKILI_ROL_ID)) return interaction.reply({ content: "Yetkin yok!", ephemeral: true });

    const hedefUye = interaction.options.getMember('kullanici');
    if (!hedefUye || hedefUye.id !== HEDEF_KISI_ID) return interaction.reply({ content: "Sadece hedef kişiye işlem yapabilirsin!", ephemeral: true });

    if (interaction.commandName === 'firlat') {
        if (!hedefUye.voice.channel) return interaction.reply({ content: "Hedef seste değil.", ephemeral: true });
        await hedefUye.voice.disconnect();
        await interaction.reply({ content: "🚀 Fırlatıldı." });
    }

    if (interaction.commandName === 'sustur') {
        const durum = interaction.options.getBoolean('durum');
        if (!hedefUye.voice.channel) return interaction.reply({ content: "Hedef seste değil.", ephemeral: true });
        await hedefUye.voice.setMute(durum);
        await interaction.reply({ content: `🤐 Susturma: ${durum ? 'Açıldı' : 'Kapatıldı'}` });
    }

    if (interaction.commandName === 'ses-kilitle') {
        const kilitle = interaction.options.getBoolean('durum');
        await interaction.deferReply({ ephemeral: true });
        const kanallar = interaction.guild.channels.cache.filter(c => c.type === 2);
        for (const [id, kanal] of kanallar) {
            if (kilitle) await kanal.permissionOverwrites.edit(HEDEF_KISI_ID, { Connect: false });
            else await kanal.permissionOverwrites.delete(HEDEF_KISI_ID);
        }
        if (kilitle && hedefUye.voice.channel) await hedefUye.voice.disconnect();
        await interaction.editReply({ content: kilitle ? "🚫 Kilitlendi." : "✅ Açıldı." });
    }
});

client.once('ready', async () => {
    console.log(`${client.user.tag} Aktif!`);
    const rest = new REST({ version: '10' }).setToken(TOKEN);
    try {
        await rest.put(Routes.applicationGuildCommands(CLIENT_ID, GUILD_ID), { body: commands });
    } catch (e) { console.error(e); }
});

app.listen(port, () => console.log(`Sunucu ${port} portunda hazır.`));
client.login(TOKEN);