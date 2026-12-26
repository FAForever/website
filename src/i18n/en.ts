/**
 * Every text a visitor can see, except for the long documents in src/content
 * and what comes from WordPress or the FAF API.
 */
export const en = {
    site: {
        name: 'Forged Alliance Forever',
        short: 'FAF',
        description:
            'Forged Alliance Forever is the free, community-run home of Supreme Commander: Forged Alliance, with matchmaking, co-op campaigns, mods, maps and battles for up to 16 players.',
        skipToContent: 'Skip to content',
    },
    nav: {
        label: 'Main',
        menu: 'Menu',
        play: 'Play',
        news: 'News',
        leaderboards: 'Leaderboards',
        clans: 'Clans',
        learn: 'Learn',
        community: 'Community',
        tutorials: 'Tutorials and guides',
        campaign: 'Campaign and co-op',
        ai: 'AI opponents',
        changes: 'What FAF changed',
        teams: 'Teams and association',
        creators: 'Content creators',
        contribute: 'Contribute',
        donate: 'Donate',
        rules: 'Rules',
        moderation: 'Moderation',
        login: 'Log in',
        register: 'Create account',
        account: 'Account',
    },
    footer: {
        play: 'Play',
        download: 'Download the client',
        resetPassword: 'Reset your password',
        community: 'Community',
        forum: 'Forum',
        wiki: 'Wiki',
        discord: 'Discord',
        follow: 'Follow FAF',
        project: 'Project',
        guidelines: 'Contribution guidelines',
        privacy: 'Privacy statement',
        terms: 'Terms of service',
        note: 'Forged Alliance Forever is run by volunteers and funded by donations. It is not affiliated with Square Enix, the owner of Supreme Commander.',
    },
    common: {
        notAvailable: '–',
        search: 'Search',
        clearSearch: 'Clear search',
        apply: 'Apply',
        previous: 'Previous',
        next: 'Next',
        pages: 'Pages',
        pageOf: (page: number, pages: number) => `Page ${page} of ${pages}`,
        unknownError:
            'Something went wrong on our side. Please try again in a few minutes, or ask for help on Discord.',
        nameSuggestionsHint: 'Start typing to see matching players.',
    },
    home: {
        title: 'Forged Alliance Forever',
        intro: 'Players have run and updated Supreme Commander: Forged Alliance here since 2011. FAF is free. You only need the game itself, from Steam or GOG.',
        play: 'Install FAF',
        discord: 'FAF on Discord',
        active: (count: string) =>
            `${count} players had a rated game in the past month.`,
        scaleTitle: 'Up to 16 players on one map',
        scaleText:
            'Armies, fleets and air forces fight at the same time, on maps of up to 81 × 81 km. This is what a large team game looks like from above.',
        scaleKey: 'Some of the icons:',
        icons: {
            tank: 'T1 tank',
            commander: 'Commander',
            fighter: 'T3 fighter',
            destroyer: 'T2 destroyer',
            shield: 'T2 shield',
            experimental: 'Experimental',
        },
        battlefieldAlt:
            'A golden Seraphim walker aims at a UEF robot in front of its base, while an aircraft hovers between them.',
        strategicAlt:
            'A battle seen from far above: hundreds of coloured icons for units and buildings on land and islands.',
        newsTitle: 'News',
        newsArchive: 'All news',
        eventsTitle: 'Tournaments',
        ladderTitle: '1v1 ladder',
        ladderMore: 'Full leaderboards',
        modesTitle: 'Game modes',
        modesAlt:
            'A base under several overlapping shield domes, seen from above during a battle.',
        modes: [
            {
                name: 'Matchmaker',
                text: 'Queue for 1v1, 2v2, 3v3 or 4v4. The client looks for opponents close to your rating.',
                label: 'Leaderboards',
                link: '/leaderboards',
            },
            {
                name: 'Custom games',
                text: 'Host a lobby for up to 16 players, with maps and mods from the vault.',
                label: 'What FAF changed in the game',
                link: '/scfa-vs-faf',
            },
            {
                name: 'Co-op',
                text: 'The original campaigns with up to four players, and missions that FAF players have written since.',
                label: 'Campaign and co-op',
                link: '/campaign-missions',
            },
            {
                name: 'Against the AI',
                text: 'M28AI, RNGAI and others play a lot better than the AI that shipped with the game.',
                label: 'AI opponents',
                link: '/ai',
            },
        ],
        factionsTitle: 'Factions',
        factions: {
            uef: {
                name: 'UEF',
                text: 'Successor to the empire that once controlled the galaxy. Imposes its authority with durable armies designed to control territory.',
            },
            cybran: {
                name: 'Cybran Nation',
                text: 'Began as a cyborg conspiracy to liberate workers enslaved by the Earth Empire. Its hit-and-run armies are fast, stealthy and versatile.',
            },
            aeon: {
                name: 'Aeon Illuminate',
                text: 'A religious order based on devotion and sacrifice. Aeon units tend to excel at one single purpose.',
            },
            seraphim: {
                name: 'Seraphim',
                text: 'Alien invaders from another dimension, seeking revenge for a bio-weapon attack by the Earth Empire. Their weapons create overwhelming destruction.',
            },
        },
    },
    play: {
        title: 'Install FAF',
        intro: 'You need a copy of Supreme Commander: Forged Alliance and a FAF account. FAF itself costs nothing.',
        buy: {
            title: 'Get Forged Alliance and start it once',
            text: 'Buy and install the game on Steam or GOG. Then start a skirmish and quit again, so that the game creates its settings.',
            steam: 'Buy on Steam',
            gog: 'Buy on GOG',
        },
        account: {
            title: 'Create your FAF account',
            text: 'Your name on the leaderboards, in chat and on the forum.',
            action: 'Create account',
            done: (name: string) => `You are logged in as ${name}.`,
        },
        link: {
            title: 'Link Steam or GOG',
            text: 'Square Enix owns Supreme Commander, not FAF. Linking proves that you own a copy. FAF learns nothing else about your Steam or GOG account and gets no access to it.',
            steam: 'Link Steam',
            gog: 'Link GOG',
        },
        download: {
            title: 'Install the FAF client',
            text: 'The client finds you opponents, and downloads maps, mods and game updates on its own.',
            windows: 'Download for Windows',
            linux: 'Download for Linux',
            fallback: 'Download from GitHub',
            meta: (version: string, megabytes: number) =>
                `Version ${version}, ${megabytes} MB`,
            linuxGuide: 'Linux installation guide',
            smartscreenTitle: 'Windows says it does not know this app?',
            smartscreenText:
                'Microsoft shows this for programs without a paid certificate. Choose “More info”, then “Run anyway”. FAF is open source, so anyone can check what it does.',
            smartscreenAlt:
                'The Windows warning, with the link More info and the button Run anyway marked.',
        },
        start: {
            title: 'Log in and pick a game',
            text: 'When you first join or host a game, the client asks where Forged Alliance is installed. These short videos show how to find the folder.',
            steam: 'Find the Steam folder',
            gog: 'Find the GOG folder',
        },
        nextTitle: 'More help',
        nextVideo: 'Video for new players',
        nextVideoText: 'New to FAF? On YouTube.',
        nextRules: 'Rules',
        nextRulesText:
            'They apply in games, in chat, on the forum and on Discord.',
        nextHelp: 'Discord',
        nextHelpText: 'Ask here if the installation does not work.',
    },
    news: {
        title: 'News',
        intro: 'The same news as in the FAF client.',
        archive: 'Older articles',
        byline: (author: string, date: string) => `${author}, ${date}`,
        back: 'All news',
        unavailable:
            'The news could not be loaded. Please try again in a few minutes.',
    },
    newshub: {
        title: 'FAF news hub',
        discord: 'Discord',
        twitch: 'Live on Twitch',
        youtube: 'YouTube',
        support: 'Support FAF',
        reportBug: 'Report a bug',
        submit: 'Submit a news item',
        events: 'Tournaments and events',
        newPlayers: 'New players',
        faq: 'Questions and answers',
        firstTime: 'First time in FAF',
        guides: 'Community guides',
        community: 'Community',
        forum: 'Forum',
        statistics: 'Player statistics',
        rules: 'Rules',
        development: 'Development',
        github: 'GitHub',
        contribute: 'Contribute',
        vaultRules: 'Vault rules',
    },
    leaderboards: {
        title: 'Leaderboards',
        boards: {
            '1v1': '1v1',
            '2v2': '2v2',
            '3v3': '3v3',
            '4v4': '4v4',
            global: 'Global',
        },
        boardsLabel: 'Leaderboard',
        modesLabel: 'Type of leaderboard',
        byRating: 'Rating',
        byLeague: 'Leagues',
        globalHint:
            'Global counts custom games. The others count matchmaker games.',
        player: 'Player',
        findPlayer: 'Player name',
        activity: 'Played within',
        months: {
            1: '30 days',
            3: '3 months',
            6: '6 months',
            12: '1 year',
        },
        rank: 'Rank',
        rating: 'Rating',
        lastGame: 'Last game',
        games: 'Games',
        count: (count: string) => `${count} players`,
        empty: 'Nobody has played on this leaderboard in that time.',
        notFound: (name: string) =>
            `No player matching “${name}”. Try a longer time span or another leaderboard.`,
        unavailable:
            'The leaderboard is still being loaded from the FAF servers. Please try again in a minute.',
    },
    leagues: {
        title: 'Leagues',
        division: 'Division',
        allDivisions: 'All divisions',
        divisionOption: (name: string, players: string) =>
            `${name} (${players})`,
        divisions: {
            bronze: 'Bronze',
            silver: 'Silver',
            gold: 'Gold',
            diamond: 'Diamond',
            master: 'Master',
            grandmaster: 'Grandmaster',
        } as Record<string, string>,
        tier: (division: string, subdivision: string) =>
            subdivision ? `${division} ${subdivision}` : division,
        season: 'Season',
        seasonNumber: (number: number) => `Season ${number}`,
        score: 'Score',
        summary: (players: string, start: string, end: string) =>
            `${players} placed players. The season runs from ${start} to ${end}.`,
        empty: 'Nobody has been placed yet.',
        notFound: (name: string) =>
            `No player matching “${name}” in this season and division.`,
        unavailable:
            'The league is still being loaded from the FAF servers. Please try again in a minute.',
    },
    clans: {
        title: 'Clans',
        intro: 'All clans on FAF. To join one, ask its leader for an invitation.',
        create: 'Create a clan',
        mine: 'My clan',
        find: 'Clan name, tag or leader',
        sort: 'Sort by',
        sorts: { members: 'Most members', newest: 'Newest', name: 'Name' },
        name: 'Clan',
        leader: 'Leader',
        members: 'Members',
        count: (count: string) => `${count} clans`,
        notFound: (query: string) => `No clan matching “${query}”.`,
        unavailable:
            'The clans could not be loaded. Please try again in a minute.',
        founder: 'Founder',
        founded: 'Founded',
        joining: 'Joining',
        byInvitation: 'By invitation',
        open: 'Open to everyone',
        joined: 'Joined',
        noDescription: 'This clan has not written a description yet.',
        actions: 'Actions',
        invite: 'Invite a player',
        edit: 'Edit clan',
        leave: 'Leave clan',
        kick: 'Remove',
        kickLabel: (name: string) => `Remove ${name} from the clan`,
        kickConfirm: (name: string) => `Remove ${name} from the clan?`,
        makeLeader: 'Make leader',
        makeLeaderLabel: (name: string) => `Make ${name} the clan leader`,
        makeLeaderConfirm: (name: string) =>
            `Hand the clan over to ${name}? You will no longer be its leader.`,
        form: {
            createTitle: 'Create a clan',
            createIntro:
                'You become the clan’s leader and can invite others. The rules apply to clan names and tags too; offensive ones lead to an immediate penalty.',
            editTitle: 'Edit clan',
            name: 'Name',
            tag: 'Tag',
            tagHint:
                'Up to 3 characters, shown in front of every member’s name.',
            description: 'Description',
            descriptionHint:
                'What other players see on your clan’s page. Links work.',
            createAction: 'Create clan',
            editAction: 'Save changes',
        },
        errors: {
            name: 'Enter a name of up to 40 characters.',
            tag: 'Enter a tag of 1 to 3 characters.',
            description: 'Enter a description of up to 1000 characters.',
            player: 'Enter the name of the player you want to invite.',
            playerNotFound: (name: string) =>
                `There is no player named “${name}”.`,
            notInClan: 'You are not in a clan.',
            notLeader: 'Only the leader can do this.',
            leaderCannotLeave:
                'You lead this clan. Make another member the leader first, or delete the clan.',
            alreadyInClan:
                'You are already in a clan. Leave it before joining another one.',
            invalidInvitation:
                'This invitation link is not valid. Ask the clan’s leader for a new one.',
        },
        inviteTitle: 'Invite a player',
        inviteIntro:
            'Creates a link that only this player can use to join your clan.',
        invitePlayer: 'Player name',
        inviteAction: 'Create invitation link',
        inviteReady: (name: string) => `Send this link to ${name}:`,
        copy: 'Copy link',
        copied: 'Copied',
        acceptTitle: (clan: string) => `Join ${clan}?`,
        acceptText: 'You have been invited to become a member of this clan.',
        acceptAction: 'Join clan',
        leaveTitle: (clan: string) => `Leave ${clan}?`,
        leaveText: 'You will need a new invitation to come back.',
        leaveAction: 'Leave clan',
        deleteTitle: 'Delete clan',
        deleteText:
            'This removes the clan for all of its members and cannot be undone.',
        deleteUnderstood: 'I want to delete this clan for good',
        deleteAction: 'Delete clan',
        done: {
            created: 'Your clan has been created.',
            updated: 'Your changes have been saved.',
            deleted: 'Your clan has been deleted.',
            joined: 'You have joined the clan.',
            left: 'You have left the clan.',
            kicked: 'The member has been removed.',
            transferred: 'The clan has a new leader.',
        },
    },
    account: {
        title: 'Your account',
        greeting: (name: string) => `Logged in as ${name}`,
        logout: 'Log out',
        back: 'Your account',
        game: 'Your game',
        profile: 'Login details',
        community: 'Community',
        steam: 'Link Steam',
        steamText: 'Prove that you own the game with your Steam account.',
        gog: 'Link GOG',
        gogText: 'Prove that you own the game with your GOG account.',
        username: 'Change username',
        usernameText: 'Possible once every 3 months.',
        email: 'Change email',
        emailText: 'The address FAF uses to reach you.',
        password: 'Change password',
        passwordText: 'For logging in to all FAF services.',
        clan: (name: string) => `My clan: ${name}`,
        clanText: 'Members, invitations and settings.',
        createClanText: 'You become its leader and can invite others.',
        report: 'Report a player',
        reportText: 'Report a breach of the rules and see your past reports.',
        usernameForm: {
            intro: 'Your old name stays reserved for you for 6 months. After the change, log out of the FAF client and back in to use chat.',
            rules: 'The rules apply to usernames too, and breaches can lead to a ban.',
            label: 'New username',
            hint: '3 to 16 characters. Starts with a letter; may contain letters, digits, - and _.',
            invalid:
                'Use 3 to 16 characters: a letter first, then letters, digits, - or _.',
            taken: 'This name is already taken.',
            action: 'Change username',
            done: 'Your username has been changed. Log out of the FAF client and back in to use it.',
        },
        emailForm: {
            label: 'New email address',
            password: 'Your password',
            invalid:
                'Enter a complete email address, such as name@example.com.',
            action: 'Change email',
            done: 'Your email address has been changed.',
        },
        passwordForm: {
            current: 'Current password',
            next: 'New password',
            hint: 'At least 6 characters.',
            repeat: 'Repeat new password',
            tooShort: 'The new password needs at least 6 characters.',
            mismatch: 'The two new passwords are not the same.',
            action: 'Change password',
            done: 'Your password has been changed. Use the new one the next time you log in.',
        },
        passwordRequired: 'Enter your current password.',
        steamPage: {
            intro: 'Takes one or two minutes. Steam has to show us that you own Forged Alliance, so your game details must be public while you link.',
            stepPublic: 'Make your game details public',
            stepPublicText:
                'In the Steam client, open your profile and go to Edit Profile, then Privacy Settings. Set “Game details” to “Public”.',
            stepLink: 'Log in to Steam and link',
            stepLinkText: 'Steam asks you to log in and sends you back here.',
            action: 'Link Steam account',
            stepPrivate: 'Make your details private again, if you like',
            stepPrivateText: 'The link stays in place.',
            troubleTitle: 'It says you do not own the game?',
            troubleText:
                'The game itself may be marked as private. Log in to Steam in your browser, open Games, find Supreme Commander and choose “Unmark as private”.',
            done: 'Your Steam account is now linked.',
        },
        gogPage: {
            intro: 'Takes one or two minutes. GOG has to show us that you own Forged Alliance, so your profile must be public while you link.',
            stepPublic: 'Make your GOG profile public',
            stepPublicText:
                'On GOG, open Orders & settings, then Privacy, and set everything to “Everyone” or “All visitors”.',
            stepCode: 'Put this code into your GOG profile',
            stepCodeText:
                'Replace the “About you” text of your profile with it:',
            noCode: 'The code could not be loaded. Please reload this page.',
            stepName: 'Tell us your GOG name',
            name: 'GOG username',
            nameInvalid: 'Enter your GOG username, 3 to 100 characters.',
            action: 'Link GOG account',
            stepPrivate: 'Change your profile back, if you like',
            stepPrivateText:
                'Both the privacy settings and the text. The link stays in place.',
            done: 'Your GOG account is now linked.',
        },
        why: 'Why is this needed?',
        whyText:
            'Square Enix owns Supreme Commander, not FAF, so every player needs their own copy. Linking only tells us that you have one. It gives FAF no access to your Steam or GOG account.',
        showScreenshots: 'Show screenshots',
        screenshotAlt: (step: string, index: number) =>
            `Screenshot ${index} for the step “${step}”`,
        resync: {
            title: 'Synchronise account',
            text: 'In rare cases, other FAF services such as the forum show an old username or email address. This sends them your current details again. Only use it when FAF support asks you to.',
            action: 'Synchronise now',
            done: 'Your details have been sent to all FAF services.',
        },
    },
    report: {
        title: 'Report a player',
        intro: 'Tell the moderators about teamkilling, griefing, insults, exploits or any other breach of the rules. They look at every report.',
        bugs: 'Found a bug instead? Tell us here:',
        bugsForum: 'Tech support forum',
        bugsGithub: 'GitHub issues',
        offender: 'Player to report',
        description: 'What happened?',
        descriptionHint:
            'If it was not in a game or in the FAF chat, add a link to a screenshot.',
        game: 'Replay ID',
        gameHint:
            'If it happened in a game. You find the number in the client’s replay list.',
        time: 'Time in the game',
        timeHint: 'When it started, for example 12:30.',
        action: 'Send report',
        done: 'Your report has been sent to the moderators.',
        errors: {
            offender: 'Enter the name of the player.',
            offenderNotFound: (name: string) =>
                `There is no player named “${name}”.`,
            description: 'Describe what happened in 2 to 2000 characters.',
            game: 'Enter the replay ID as a number, or leave the field empty.',
            gameNotFound: (id: string) => `There is no game with the ID ${id}.`,
        },
        listTitle: 'Your reports',
        listEmpty: 'You have not reported anyone.',
        listUnavailable: 'Your past reports could not be loaded.',
        created: 'Date',
        offenders: 'Player',
        gameColumn: 'Game',
        moderator: 'Moderator',
        notice: 'Answer',
        status: 'Status',
        statuses: {
            AWAITING: 'Waiting',
            PROCESSING: 'In progress',
            COMPLETED: 'Completed',
            DISCARDED: 'Dismissed',
        } as Record<string, string>,
    },
    campaign: {
        title: 'Campaign and co-op',
        intro: 'The original missions, playable with up to four players, and what FAF players have added.',
        sections: [
            {
                image: 'campaign-original.webp',
                title: 'The four original campaigns',
                text: 'All 24 missions of the UEF, Cybran, Aeon and Forged Alliance campaigns are unlocked in the FAF client.',
            },
            {
                image: 'campaign-seraphim.webp',
                title: 'The Seraphim’s last stand',
                text: 'A campaign made by FAF players. The coalition has beaten the Seraphim, who gather what they have left. It is hard.',
            },
            {
                image: 'campaign-coalition.webp',
                title: 'A new coalition campaign',
                text: 'Contributors are also working on a co-op campaign in which you play the UEF, Cybran or Aeon.',
            },
            {
                image: 'campaign-missions.webp',
                title: 'Standalone missions',
                text: 'Single missions that belong to no campaign. In one you rescue civilians on Theta, in another you bring down a Novax station.',
            },
        ],
        buildTitle: 'Making missions',
        buildText:
            'If you want to write a mission yourself, the campaign developers have their own Discord and help with the first steps.',
        buildLink: 'Campaign development Discord',
    },
    ai: {
        title: 'AI opponents',
        intro: 'Four AIs written by FAF players. All of them are much stronger than the original one, especially on 5 × 5 and 10 × 10 km land maps. You find them in the client under Mods.',
        by: (author: string) => `by ${author}`,
        devlog: 'Development log',
        list: [
            {
                name: 'M28AI',
                author: 'Maudlin27',
                image: 'ai-maudlin.webp',
                text: 'The successor to M27AI, rewritten to run faster in large team games. Many players consider it the strongest AI on FAF.',
                link: 'https://forum.faforever.com/topic/5331/m28ai-devlog',
            },
            {
                name: 'RNGAI',
                author: 'relent0r',
                image: 'ai-relentor.webp',
                text: 'Plays the way ladder players do. A good sparring partner for learning 1v1.',
                link: 'https://forums.faforever.com/viewtopic.php?f=88&t=19149',
            },
            {
                name: 'AI-Swarm',
                author: 'AzraelianAngel',
                image: 'ai-azrael.webp',
                text: 'Known for its solid economy. Leans on land armies, but adapts to air and naval maps.',
                link: 'https://forum.faforever.com/topic/53/ai-swarm-ai-mod-for-faforever',
            },
            {
                name: 'AI-Uveso',
                author: 'Uveso',
                image: 'ai-uveso.webp',
                text: 'Several opponents in one: choose between Adaptive, Overwhelm, Rush, Experimental and Easy.',
                link: 'https://forum.faforever.com/topic/350/ai-uveso-v98-ai-mod-for-faforever',
            },
        ],
        cheatTitle: 'Making the AI stronger',
        cheatText:
            'Set the “AIx Cheat Multiplier” in the lobby under Options, AI Options. At 1.1 the AI gets 1.1 times the resources and build power. 1.1 or 1.2 is a challenge for most players.',
    },
    changes: {
        title: 'What FAF changed',
        intro: 'The most important differences between the Steam version and FAF.',
        sections: [
            {
                title: 'Support factories',
                items: [
                    'Your first T2 or T3 factory is a headquarters that unlocks the new units.',
                    'Further factories of that tier are cheaper support factories. They work as long as the headquarters stands, so you can mass-produce T2 and T3 armies.',
                ],
            },
            {
                title: 'Hotkeys',
                items: [
                    'Hotbuild queues buildings and units with a key instead of the build menu. Press the same key again to cycle through the options.',
                ],
            },
            {
                title: 'Lobby',
                items: [
                    'Up to 16 players in one game.',
                    'Restrict single units, not just whole categories.',
                    'Balance the teams automatically by rating.',
                ],
            },
            {
                title: 'Overcharge',
                items: [
                    'Overcharge needs 7500 stored energy and the ACU stores only 3900, so build an energy storage first.',
                    'More damage now costs more energy. That makes T3 units better against an ACU.',
                    'Auto-overcharge fires at the best target whenever it can.',
                ],
            },
            {
                title: 'Veterancy',
                items: [
                    'Veterancy counts destroyed mass instead of kills. For the first level, most units have to destroy 125% (T3) to 200% (T1) of their own mass cost.',
                    'All units that damaged a target share in it, in proportion to the damage they did.',
                ],
            },
            {
                title: 'Navy and targeting',
                items: [
                    'Ships leave wrecks under water that you can reclaim for mass.',
                    'Give groups a target priority, such as engineers, economy or ACU first: right-click the attack order.',
                ],
            },
            {
                title: 'Balance',
                items: [
                    'The worst outliers are fixed, such as the Restorer’s anti-air damage and homing MMLs.',
                    'T1 transports can no longer carry ACUs.',
                    'T1 air scouts are much cheaper and have radar and sonar.',
                    'T1 bombers no longer hover-bomb, and are stronger in exchange.',
                    'ACU upgrades and support ACUs have been rebalanced.',
                    'An exploding ACU does 2500 damage, so fewer games end in a draw.',
                    'Every faction has a mobile T3 anti-air unit, and static T3 anti-air is much cheaper.',
                    'T1 engineers can build air staging facilities.',
                ],
            },
        ],
        moreTitle: 'Full list',
        moreText:
            'The wiki lists all differences from the Steam version. The patch notes go back to 2015.',
        wiki: 'Differences in the wiki',
        patchNotes: 'Patch notes',
    },
    tutorials: {
        title: 'Tutorials and guides',
        intro: 'A selection, sorted by what you want to learn. Start at the top if you are new.',
        sections: [
            {
                title: 'New to FAF',
                guides: [
                    {
                        title: 'A Supreme Commander tutorial',
                        by: 'Video',
                        text: 'The first video to watch if you have never played the game.',
                        link: 'https://www.youtube.com/watch?v=Nks9loE96ok',
                    },
                    {
                        title: 'Beginner’s guide to Forged Alliance',
                        by: 'Wiki',
                        text: 'The basics: economy, units, factions and controls.',
                        link: 'https://wiki.faforever.com/Play/Learning-SupCom/Beginners-Guide-to-Forged-Alliance',
                    },
                    {
                        title: 'Three essential habits',
                        by: 'WiseOldDog',
                        text: 'Play, watch your replays, talk to people. What to do in your first weeks.',
                        link: 'https://wiki.faforever.com/Play/Learning/Three-Essential-Habits-for-the-New-Player',
                    },
                    {
                        title: 'Hotkey guide',
                        by: 'Notion',
                        text: 'Which keys to set up first.',
                        link: 'https://app.notion.com/p/Hotkey-Guide-22895eec16af8001a395c81153e6829b',
                    },
                ],
            },
            {
                title: 'Getting better',
                guides: [
                    {
                        title: 'Basic concepts in depth',
                        by: 'Google Docs',
                        text: 'How economy, map control and army depend on each other, with pictures.',
                        link: 'https://docs.google.com/document/d/13S4nBDfcBK4WmFtykXGKNmvIPe9L2nbiriISpHNgE4U/edit',
                    },
                    {
                        title: 'The eco compendium',
                        by: 'Google Docs',
                        text: 'Everything about mass, energy and build power. Long, to look things up in.',
                        link: 'https://docs.google.com/document/d/1T7iWUZtmVKdUQZKOdDSPCfIbHa5Pj2MzqBoBQJ9OK3Y/edit',
                    },
                    {
                        title: 'How I manage my economy',
                        by: 'Yudi, video',
                        text: 'Economy explained during a real game.',
                        link: 'https://www.youtube.com/watch?v=X7QvwsjvMUE',
                    },
                    {
                        title: 'The six laws',
                        by: 'Blackheart',
                        text: 'How to practise, not what to build.',
                        link: 'https://forum.faforever.com/topic/1222/how-to-improve-forever-6-laws',
                    },
                    {
                        title: 'Unit micro',
                        by: 'Wiki',
                        text: 'When controlling single units is worth your attention, and how to do it.',
                        link: 'https://wiki.faforever.com/Play/Learning/Unit-Micro',
                    },
                    {
                        title: 'UI mods for the improving player',
                        by: 'Sladow-Noob',
                        text: 'Two dozen common UI mods, from essential to not worth it.',
                        link: 'https://forum.faforever.com/topic/7346/ui-mod-guide-for-the-improving-player',
                    },
                ],
            },
            {
                title: '1v1 ladder',
                guides: [
                    {
                        title: 'Beginner 1v1 guide',
                        by: 'Wiki, by FAF trainers',
                        text: 'Your first ladder games: opening, scouting, raiding.',
                        link: 'https://wiki.faforever.com/en/Play/Learning-SupCom/Beginner-1v1-Guide',
                    },
                    {
                        title: 'Ladder 1v1 in five parts',
                        by: 'arma473',
                        text: 'From a strong start to lessons from Zock’s coaching.',
                        link: 'https://forum.faforever.com/topic/766/ladder-1v1-beginner-intermediate-and-advanced-topics-by-arma473',
                    },
                    {
                        title: 'The 5x5 guide',
                        by: 'Notion',
                        text: 'Small maps, which are often decided within ten minutes.',
                        link: 'https://app.notion.com/p/5x5-Guide-2ae95eec16af8024a90cf3144688d236',
                    },
                    {
                        title: 'Road to Grandmaster',
                        by: 'Bullydozer, video series',
                        text: 'Twelve episodes of climbing the ladder, with commentary.',
                        link: 'https://www.youtube.com/playlist?list=PL2KsYMs6o6iKRasUUyaNnrVSjvLnaAQmL',
                    },
                    {
                        title: 'Build orders by map',
                        by: 'FA Companion, by Sheppy',
                        text: 'Pick a map and see build orders for it.',
                        link: 'https://fa-companion.services.atlantishq.de/maps',
                    },
                ],
            },
            {
                title: 'Seton’s Clutch',
                guides: [
                    {
                        title: 'Seton’s for beginners',
                        by: 'CheeseBerry',
                        text: 'How a normal game runs and what each position does.',
                        link: 'https://github.com/FAForeverRustClient/guides/blob/main/guides/setons-ultimate-beginner.md',
                    },
                    {
                        title: 'Seton’s for novices',
                        by: 'CheeseBerry',
                        text: 'Where the reclaim is, how navy fights go, and common traps.',
                        link: 'https://github.com/FAForeverRustClient/guides/blob/main/guides/setons-ultimate-novice.md',
                    },
                    {
                        title: 'Openings for every position',
                        by: 'Seraphim-Noob, video series',
                        text: 'Air, beach, rock and front, one video each.',
                        link: 'https://www.youtube.com/playlist?list=PL6dXnF6FpYLKdITm7CUplyfzrgwTkSw-p',
                    },
                ],
            },
        ],
        library: 'All guides, videos and build orders',
        wiki: 'Learning section of the wiki',
        trainerTitle: 'Trainers',
        trainerText:
            'Volunteers from the trainer team look at your replays and practise with you. Post a replay on the FAF Discord, or join the training Discord.',
        trainerReplay: 'Have a replay reviewed',
        trainerDiscord: 'Training Discord',
    },
    creators: {
        title: 'Content creators',
        intro: 'People who cast, stream or explain FAF games.',
        unavailable:
            'The list could not be loaded. Please try again in a few minutes.',
        groups: {
            players: {
                title: 'Top players',
                text: 'They play in tournaments and near the top of the leaderboards. Good to learn from.',
            },
            casters: {
                title: 'Casts and entertainment',
                text: 'Commented games, streams, guides and memes.',
            },
        },
        languages: { en: 'English', ru: 'Russian' },
        latest: 'Latest video',
        youtube: 'YouTube',
        twitch: 'Twitch',
        people: {
            jagged: {
                name: 'Jagged Appliance',
                text: 'Casts tournaments and ladder games, and has been near the top of the ladder for years.',
            },
            yudi: {
                name: 'Yudi',
                text: 'Seton’s Clutch and 1v1 from the player’s view. Played in the grand finals of Legend of the Stars 2026.',
            },
            farmsletje: {
                name: 'Farmsletje',
                text: 'Tournament games and team games from the player’s view.',
            },
            bullydozer: {
                name: 'Bullydozer',
                text: 'Documents the road to grandmaster in 1v1, with replay reviews.',
            },
            zlo: {
                name: 'ZLO',
                text: 'Streams 1v1 tournaments and unusual strategies.',
            },
            robogear: {
                name: 'Robogear',
                text: 'Casts big battles and tournaments, and is a highly rated player.',
            },
            seraphimNoob: {
                name: 'Seraphim-Noob',
                text: 'Seton’s Clutch tutorials: build orders for each position and replay reviews.',
            },
            harzer99: {
                name: 'harzer99',
                text: 'Experiments and games by a strong ladder player.',
            },
            gyle: {
                name: 'Gyle',
                text: 'The best known FAF caster, with several hundred episodes.',
            },
            derp: {
                name: 'The Meme Commander (Derp)',
                text: 'Memes, casts and tournament streams.',
            },
            strategicLaunch: {
                name: 'Strategic Launch',
                text: 'Casts several games a week and explains the strategy behind them.',
            },
            commissar: {
                name: 'The Commissar',
                text: 'Weekly casts of large custom games. Takes replays from viewers.',
            },
            endranii: { name: 'Endranii', text: 'Casts of tournament finals.' },
            willow: {
                name: 'Willow’s Duality',
                text: 'Casts with commentary and analysis.',
            },
            duelist: {
                name: 'TheDuelist',
                text: 'Casts, ladder games and the maths behind units.',
            },
            tacticalTakeover: {
                name: 'Tactical Takeover',
                text: 'Casts from 1v1 to 8v8.',
            },
            yuri: {
                name: 'Professional Supreme',
                text: 'Second channel of Yuri The Professional, with long, entertaining casts.',
            },
            putin: { name: 'FAF Putin', text: 'Dual Gap, nearly every week.' },
            lenkin: {
                name: 'Lenkin',
                text: 'Streams Dual Gap and other maps.',
            },
        },
    },
    teams: {
        title: 'Teams and association',
        intro: 'FAF has no company behind it. Teams of volunteers run it, and each decides about its own area.',
        lead: (name: string) => `Led by ${name}`,
        list: {
            balance: {
                name: 'Balance team',
                text: 'Keeps the four factions equally strong and decides about changes to units.',
            },
            campaign: {
                name: 'Campaign team',
                text: 'Makes and maintains the campaign and co-op missions.',
            },
            creative: {
                name: 'Creative team',
                text: 'Looks after the map and mod vault: its rules, which maps count for rating, and recommendations.',
            },
            devops: {
                name: 'DevOps team',
                text: 'Runs the servers and keeps the services behind FAF working.',
            },
            faflive: {
                name: 'FAFLive team',
                text: 'Runs the FAFLive channel on Twitch, where tournaments are cast.',
            },
            game: {
                name: 'Game team',
                text: 'Develops the game itself: fixes, performance and new features.',
            },
            matchmaking: {
                name: 'Matchmaking team',
                text: 'Chooses the maps for the matchmaker and takes care of its queues.',
            },
            moderation: {
                name: 'Moderation team',
                text: 'Handles reports and appeals, in games, in chat, on the forum and on Discord.',
            },
            promotions: {
                name: 'Promotions team',
                text: 'Writes the news and posts for social media, and promotes tournaments.',
            },
            tournament: {
                name: 'Tournament team',
                text: 'Organises tournaments and helps players who want to host their own.',
            },
            trainer: {
                name: 'Trainer team',
                text: 'Helps new players to improve, and writes and collects guides.',
            },
        },
        more: 'Team duties and elections in the wiki',
        associationTitle: 'The association',
        associationText:
            'FAF belongs to a non-profit association registered in Denmark. It owns the project, though not Supreme Commander itself. Early each year, its members elect the board that makes the big decisions.',
        board: (date: string, president: string, members: string) =>
            `Board as of ${date}: ${president} (president), ${members}.`,
        associationMore: 'About the association',
        associationStatutes: 'Statutes',
        associationJoin: 'Become a member',
    },
    contribute: {
        title: 'Contribute',
        intro: 'FAF is built and run by volunteers. This is where help is needed.',
        sections: [
            {
                image: 'contribute-transport.webp',
                title: 'Write code',
                text: 'The game uses Lua, the server Python and the client Java. Ask on Discord first, the developers will tell you where to start.',
                links: [
                    { label: 'Join the Discord', to: 'discord' },
                    {
                        label: 'FAF on GitHub',
                        to: 'https://github.com/FAForever',
                    },
                ],
            },
            {
                image: 'strategic-map.webp',
                title: 'Make maps and mods',
                text: 'Upload them to the vault and everyone can download them in the client.',
                links: [
                    {
                        label: 'Map editor guide',
                        to: 'https://wiki.faforever.com/en/Development/Mapping/FA-Forever-Map-Editor',
                    },
                    {
                        label: 'Modding guide',
                        to: 'https://wiki.faforever.com/en/Development/Modding/Modding',
                    },
                    {
                        label: 'Video series',
                        to: 'https://www.youtube.com/playlist?list=PL0nxuIUIjpFvqJ5i1HfPwoA8FnBCtGLWn',
                    },
                ],
            },
            {
                image: 'contribute-units.webp',
                title: 'Test new versions',
                text: 'Testers try balance patches, client updates, mods and AIs before release. Pick the tester role on Discord.',
                links: [
                    {
                        label: 'Get the tester role',
                        to: 'https://discord.com/channels/197033481883222026/1111359811230113814',
                    },
                ],
            },
            {
                image: 'contribute-artwork.webp',
                title: 'Design and promote',
                text: 'Tournaments need logos, posters, avatars and animations. All styles are welcome.',
                links: [
                    {
                        label: 'Meet the promotions team',
                        to: 'https://discord.com/channels/197033481883222026/1108833863817498656',
                    },
                ],
            },
        ],
        donateTitle: 'Donations',
        donateText: 'Donations pay for the servers and for tournament prizes.',
        donateLink: 'Donate',
    },
    donate: {
        title: 'Donate',
        intro: 'FAF is non-profit. Donations pay for servers and tournament prizes.',
        shareTitle: 'Where the money goes',
        shares: [
            { label: 'Servers and infrastructure', percent: 56 },
            { label: 'Tournament prizes', percent: 44 },
        ],
        patreonTitle: 'Patreon, monthly',
        patreonText:
            'You can choose what your money is for: tournament prizes, infrastructure, or wherever it is needed. There are small rewards.',
        patreon: 'Support FAF on Patreon',
        paypalTitle: 'PayPal, once',
        paypalText: 'Any amount, without a subscription.',
        paypal: 'Donate with PayPal',
    },
    documents: {
        rules: 'Rules',
        moderation: 'Moderation',
        privacy: 'Privacy statement',
        tos: 'Terms of service',
        cg: 'Contribution guidelines',
        contents: 'On this page',
    },
    login: {
        failed: 'The login did not work. Please try again.',
        cancelled: 'The login was cancelled.',
        loggedOut: 'You have been logged out.',
        expiredTitle: 'Please log in again',
        expiredText:
            'Your login has expired, so nothing has been changed or sent. Log in and repeat the last step.',
        action: 'Log in',
    },
    errors: {
        notFoundTitle: 'Page not found',
        notFoundText: 'This page does not exist, or it has moved.',
        home: 'Go to the home page',
        failedTitle: 'Internal error',
        failedText:
            'Please try again in a few minutes. If it keeps happening, tell us on Discord.',
        unavailableTitle: 'The FAF servers are not answering',
        unavailableText: 'Please try again in a few minutes.',
        forbiddenTitle: 'This request was blocked',
        forbiddenText:
            'The form was not sent from this website. Go back, reload the page and try again.',
    },
}
