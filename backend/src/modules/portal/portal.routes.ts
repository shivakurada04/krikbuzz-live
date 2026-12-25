import { Router, Request, Response } from 'express';
import { Match, MatchGame, Innings, Team, Player } from '../../models';
import { formatOvers, calculateRunRate } from '../../engine/scoreEngine';

const router = Router();

const TEST_TEAMS = [
  { name: 'India', code: 'IND', flag: '🇮🇳', rating: 121 },
  { name: 'Australia', code: 'AUS', flag: '🇦🇺', rating: 118 },
  { name: 'England', code: 'ENG', flag: '🏴󠁧󠁢󠁥󠁮󠁧󠁿', rating: 112 },
  { name: 'South Africa', code: 'RSA', flag: '🇿🇦', rating: 110 },
  { name: 'New Zealand', code: 'NZ', flag: '🇳🇿', rating: 108 },
  { name: 'Pakistan', code: 'PAK', flag: '🇵🇰', rating: 103 },
  { name: 'Sri Lanka', code: 'SL', flag: '🇱🇰', rating: 98 },
  { name: 'West Indies', code: 'WI', flag: '🌴', rating: 94 },
  { name: 'Bangladesh', code: 'BAN', flag: '🇧🇩', rating: 91 },
  { name: 'Afghanistan', code: 'AFG', flag: '🇦🇫', rating: 88 },
  { name: 'Ireland', code: 'IRE', flag: '🇮🇪', rating: 74 },
  { name: 'Zimbabwe', code: 'ZIM', flag: '🇿🇼', rating: 69 },
];

const ASSOCIATE_TEAMS = [
  'Uganda', 'Malaysia', 'Nepal', 'Germany', 'Namibia', 'Denmark',
  'Singapore', 'Papua New Guinea', 'Kuwait', 'Vanuatu', 'Jersey', 'Oman',
];

type Trend = 'up' | 'down' | 'same';

interface PlayerRankingRow {
  pos: number;
  trend: Trend;
  name: string;
  country: string;
  points: number;
}

const ICC_RANKINGS: {
  men: {
    Batting: Record<'TEST' | 'ODI' | 'T20', PlayerRankingRow[]>;
    Bowling: Record<'TEST' | 'ODI' | 'T20', PlayerRankingRow[]>;
    AllRounder: Record<'TEST' | 'ODI' | 'T20', PlayerRankingRow[]>;
    Teams: Record<'TEST' | 'ODI' | 'T20', Array<{ pos: number; trend: Trend; team: string; rating: number; points: number }>>;
  };
  women: {
    Batting: Record<'ODI' | 'T20', PlayerRankingRow[]>;
    Bowling: Record<'ODI' | 'T20', PlayerRankingRow[]>;
    AllRounder: Record<'ODI' | 'T20', PlayerRankingRow[]>;
    Teams: Record<'ODI' | 'T20', Array<{ pos: number; trend: Trend; team: string; rating: number; points: number }>>;
  };
} = {
  men: {
    Batting: {
      TEST: [
        { pos: 1, trend: 'up', name: 'Joe Root', country: 'England', points: 875 },
        { pos: 2, trend: 'down', name: 'Harry Brook', country: 'England', points: 816 },
        { pos: 3, trend: 'up', name: 'Travis Head', country: 'Australia', points: 803 },
        { pos: 4, trend: 'down', name: 'Temba Bavuma', country: 'South Africa', points: 802 },
        { pos: 5, trend: 'down', name: 'Steven Smith', country: 'Australia', points: 774 },
        { pos: 6, trend: 'same', name: 'Rishabh Pant', country: 'India', points: 735 },
        { pos: 7, trend: 'up', name: 'Glenn Phillips', country: 'New Zealand', points: 721 },
      ],
      ODI: [
        { pos: 1, trend: 'same', name: 'Shubman Gill', country: 'India', points: 796 },
        { pos: 2, trend: 'up', name: 'Rohit Sharma', country: 'India', points: 765 },
        { pos: 3, trend: 'down', name: 'Babar Azam', country: 'Pakistan', points: 752 },
        { pos: 4, trend: 'up', name: 'Virat Kohli', country: 'India', points: 744 },
        { pos: 5, trend: 'same', name: 'Daryl Mitchell', country: 'New Zealand', points: 728 },
      ],
      T20: [
        { pos: 1, trend: 'up', name: 'Travis Head', country: 'Australia', points: 855 },
        { pos: 2, trend: 'same', name: 'Abhishek Sharma', country: 'India', points: 829 },
        { pos: 3, trend: 'up', name: 'Tilak Varma', country: 'India', points: 804 },
        { pos: 4, trend: 'down', name: 'Phil Salt', country: 'England', points: 791 },
        { pos: 5, trend: 'same', name: 'Suryakumar Yadav', country: 'India', points: 780 },
      ],
    },
    Bowling: {
      TEST: [
        { pos: 1, trend: 'same', name: 'Jasprit Bumrah', country: 'India', points: 904 },
        { pos: 2, trend: 'up', name: 'Kagiso Rabada', country: 'South Africa', points: 856 },
        { pos: 3, trend: 'down', name: 'Pat Cummins', country: 'Australia', points: 841 },
        { pos: 4, trend: 'up', name: 'Josh Hazlewood', country: 'Australia', points: 830 },
        { pos: 5, trend: 'same', name: 'Ravindra Jadeja', country: 'India', points: 801 },
      ],
      ODI: [
        { pos: 1, trend: 'up', name: 'Maheesh Theekshana', country: 'Sri Lanka', points: 680 },
        { pos: 2, trend: 'down', name: 'Rashid Khan', country: 'Afghanistan', points: 669 },
        { pos: 3, trend: 'up', name: 'Kuldeep Yadav', country: 'India', points: 658 },
        { pos: 4, trend: 'same', name: 'Keshav Maharaj', country: 'South Africa', points: 645 },
        { pos: 5, trend: 'up', name: 'Mitchell Starc', country: 'Australia', points: 633 },
      ],
      T20: [
        { pos: 1, trend: 'up', name: 'Varun Chakaravarthy', country: 'India', points: 735 },
        { pos: 2, trend: 'down', name: 'Adil Rashid', country: 'England', points: 718 },
        { pos: 3, trend: 'up', name: 'Akeal Hosein', country: 'West Indies', points: 707 },
        { pos: 4, trend: 'same', name: 'Wanindu Hasaranga', country: 'Sri Lanka', points: 696 },
        { pos: 5, trend: 'up', name: 'Adam Zampa', country: 'Australia', points: 684 },
      ],
    },
    AllRounder: {
      TEST: [
        { pos: 1, trend: 'same', name: 'Ravindra Jadeja', country: 'India', points: 400 },
        { pos: 2, trend: 'up', name: 'Marco Jansen', country: 'South Africa', points: 325 },
        { pos: 3, trend: 'down', name: 'Pat Cummins', country: 'Australia', points: 298 },
        { pos: 4, trend: 'up', name: 'Ben Stokes', country: 'England', points: 281 },
        { pos: 5, trend: 'same', name: 'Axar Patel', country: 'India', points: 266 },
      ],
      ODI: [
        { pos: 1, trend: 'up', name: 'Azmatullah Omarzai', country: 'Afghanistan', points: 296 },
        { pos: 2, trend: 'down', name: 'Mohammad Nabi', country: 'Afghanistan', points: 292 },
        { pos: 3, trend: 'same', name: 'Sikandar Raza', country: 'Zimbabwe', points: 288 },
        { pos: 4, trend: 'up', name: 'Ravindra Jadeja', country: 'India', points: 274 },
        { pos: 5, trend: 'same', name: 'Glenn Maxwell', country: 'Australia', points: 261 },
      ],
      T20: [
        { pos: 1, trend: 'same', name: 'Hardik Pandya', country: 'India', points: 252 },
        { pos: 2, trend: 'up', name: 'Dipendra Singh Airee', country: 'Nepal', points: 233 },
        { pos: 3, trend: 'down', name: 'Liam Livingstone', country: 'England', points: 226 },
        { pos: 4, trend: 'up', name: 'Marcus Stoinis', country: 'Australia', points: 218 },
        { pos: 5, trend: 'same', name: 'Axar Patel', country: 'India', points: 205 },
      ],
    },
    Teams: {
      T20: [
        { pos: 1, trend: 'same', team: 'India', rating: 271, points: 18428 },
        { pos: 2, trend: 'same', team: 'Australia', rating: 262, points: 15196 },
        { pos: 3, trend: 'up', team: 'England', rating: 256, points: 14848 },
        { pos: 4, trend: 'down', team: 'South Africa', rating: 250, points: 12500 },
        { pos: 5, trend: 'same', team: 'New Zealand', rating: 247, points: 12103 },
      ],
      ODI: [
        { pos: 1, trend: 'same', team: 'India', rating: 121, points: 5445 },
        { pos: 2, trend: 'same', team: 'Australia', rating: 118, points: 4956 },
        { pos: 3, trend: 'up', team: 'South Africa', rating: 111, points: 4440 },
        { pos: 4, trend: 'down', team: 'Pakistan', rating: 107, points: 4173 },
        { pos: 5, trend: 'same', team: 'New Zealand', rating: 102, points: 3978 },
      ],
      TEST: [
        { pos: 1, trend: 'same', team: 'Australia', rating: 124, points: 4340 },
        { pos: 2, trend: 'up', team: 'South Africa', rating: 119, points: 3689 },
        { pos: 3, trend: 'down', team: 'India', rating: 116, points: 4408 },
        { pos: 4, trend: 'same', team: 'England', rating: 109, points: 4687 },
        { pos: 5, trend: 'same', team: 'New Zealand', rating: 101, points: 3333 },
      ],
    },
  },
  women: {
    Batting: {
      ODI: [
        { pos: 1, trend: 'same', name: 'Laura Wolvaardt', country: 'South Africa', points: 773 },
        { pos: 2, trend: 'up', name: 'Smriti Mandhana', country: 'India', points: 738 },
        { pos: 3, trend: 'down', name: 'Nat Sciver-Brunt', country: 'England', points: 721 },
        { pos: 4, trend: 'same', name: 'Beth Mooney', country: 'Australia', points: 706 },
        { pos: 5, trend: 'up', name: 'Harmanpreet Kaur', country: 'India', points: 689 },
      ],
      T20: [
        { pos: 1, trend: 'same', name: 'Beth Mooney', country: 'Australia', points: 769 },
        { pos: 2, trend: 'up', name: 'Tahlia McGrath', country: 'Australia', points: 741 },
        { pos: 3, trend: 'same', name: 'Smriti Mandhana', country: 'India', points: 729 },
        { pos: 4, trend: 'down', name: 'Laura Wolvaardt', country: 'South Africa', points: 712 },
        { pos: 5, trend: 'up', name: 'Shafali Verma', country: 'India', points: 694 },
      ],
    },
    Bowling: {
      ODI: [
        { pos: 1, trend: 'same', name: 'Sophie Ecclestone', country: 'England', points: 770 },
        { pos: 2, trend: 'up', name: 'Ashleigh Gardner', country: 'Australia', points: 724 },
        { pos: 3, trend: 'same', name: 'Deepti Sharma', country: 'India', points: 698 },
      ],
      T20: [
        { pos: 1, trend: 'same', name: 'Sophie Ecclestone', country: 'England', points: 782 },
        { pos: 2, trend: 'up', name: 'Deepti Sharma', country: 'India', points: 745 },
        { pos: 3, trend: 'down', name: 'Megan Schutt', country: 'Australia', points: 716 },
      ],
    },
    AllRounder: {
      ODI: [
        { pos: 1, trend: 'up', name: 'Ashleigh Gardner', country: 'Australia', points: 468 },
        { pos: 2, trend: 'down', name: 'Natalie Sciver-Brunt', country: 'England', points: 441 },
        { pos: 3, trend: 'same', name: 'Deepti Sharma', country: 'India', points: 392 },
      ],
      T20: [
        { pos: 1, trend: 'same', name: 'Hayley Matthews', country: 'West Indies', points: 410 },
        { pos: 2, trend: 'up', name: 'Amelia Kerr', country: 'New Zealand', points: 388 },
        { pos: 3, trend: 'same', name: 'Deepti Sharma', country: 'India', points: 365 },
      ],
    },
    Teams: {
      T20: [
        { pos: 1, trend: 'same', team: 'Australia', rating: 294, points: 11466 },
        { pos: 2, trend: 'same', team: 'England', rating: 279, points: 10602 },
        { pos: 3, trend: 'same', team: 'India', rating: 267, points: 10947 },
        { pos: 4, trend: 'same', team: 'New Zealand', rating: 254, points: 8890 },
        { pos: 5, trend: 'same', team: 'South Africa', rating: 248, points: 8680 },
      ],
      ODI: [
        { pos: 1, trend: 'same', team: 'Australia', rating: 164, points: 4920 },
        { pos: 2, trend: 'same', team: 'England', rating: 132, points: 3960 },
        { pos: 3, trend: 'same', team: 'India', rating: 125, points: 3875 },
        { pos: 4, trend: 'same', team: 'South Africa', rating: 119, points: 3570 },
        { pos: 5, trend: 'same', team: 'New Zealand', rating: 109, points: 3161 },
      ],
    },
  },
};

const NEWS_ITEMS = [
  {
    id: 'n1',
    category: 'Latest News',
    series: 'INDIA VS AUSTRALIA T20',
    title: 'Pace and spin balance defines India vs Australia death overs',
    summary: 'Tactical matchups in overs 16-20 are proving decisive as batters target shorter straight boundaries.',
    image: '/images/news-1.svg',
    timeAgo: '15m ago',
  },
  {
    id: 'n2',
    category: 'Premium Editorials',
    series: 'STATS & ANALYSIS',
    title: 'How required run rate pressure shapes T20 chases after over 12',
    summary: 'Ball-by-ball win probability models highlight the value of keeping seven wickets in hand.',
    image: '/images/news-2.svg',
    timeAgo: '1h ago',
  },
  {
    id: 'n3',
    category: 'Spotlight',
    series: 'WORLD CRICKET',
    title: 'Associate nations step up preparations for global T20 qualifiers',
    summary: 'Namibia, Nepal, and Uganda fine-tune powerplay bowling plans ahead of regional tournaments.',
    image: '/images/news-3.svg',
    timeAgo: '2h ago',
  },
  {
    id: 'n4',
    category: 'Opinions',
    series: 'HARSHA BHOGLE',
    title: 'Why fearless middle-order intent changes modern T20 par scores',
    summary: 'Teams are no longer settling for 170 on true surfaces when depth extends to number eight.',
    image: '/images/news-1.svg',
    timeAgo: '4h ago',
  },
  {
    id: 'n5',
    category: 'Interviews',
    series: 'TEAM INDIA',
    title: 'Adapting lengths early with the new ball is key in night games',
    summary: 'Fast bowlers discuss reading dew and pace off the surface during the powerplay.',
    image: '/images/news-2.svg',
    timeAgo: '6h ago',
  },
  {
    id: 'n6',
    category: 'Live Blogs',
    series: 'MATCH CENTRE',
    title: 'Live tactical notes, over predictions, and fan Q&A from the demo match',
    summary: 'Follow every ball, milestone, and over-by-over Worm & Manhattan trend in real time.',
    image: '/images/news-3.svg',
    timeAgo: 'Live',
  },
];

const SCHEDULE_ITEMS = [
  {
    id: 's1',
    series: 'India vs Australia T20I Series',
    match: 'IND vs AUS · Demo Match (Always Live)',
    format: 'T20',
    status: 'LIVE',
    startTime: 'In Progress',
    venue: 'Melbourne Cricket Ground',
  },
  {
    id: 's2',
    series: 'Border-Gavaskar & White-Ball Tour',
    match: 'AUS vs NZ · 3rd Test',
    format: 'TEST',
    status: 'UPCOMING',
    startTime: 'Tomorrow · 5:00 AM',
    venue: 'Sydney Cricket Ground',
  },
  {
    id: 's3',
    series: 'England Tour of South Africa',
    match: 'RSA vs ENG · 2nd Test',
    format: 'TEST',
    status: 'UPCOMING',
    startTime: 'Tomorrow · 1:30 PM',
    venue: 'Newlands, Cape Town',
  },
];

router.get('/overview', async (_req: Request, res: Response) => {
  const matches = await Match.findAll({
    include: [
      { model: Team, as: 'teamA' },
      { model: Team, as: 'teamB' },
    ],
  });

  const liveMatches = await Promise.all(
    matches.map(async (m) => {
      const innings = m.current_game_id
        ? await Innings.findAll({
            where: { game_id: m.current_game_id },
            include: [{ model: Team, as: 'battingTeam' }],
            order: [['innings_number', 'ASC']],
          })
        : [];
      return {
        ...m.toJSON(),
        innings: innings.map((inn) => ({
          ...inn.toJSON(),
          overs: formatOvers(inn.legal_balls),
          runRate: calculateRunRate(inn.runs, inn.legal_balls),
        })),
      };
    }),
  );

  const recentResults = await MatchGame.findAll({
    where: { status: 'COMPLETED' },
    order: [['id', 'DESC']],
    limit: 5,
  });

  res.json({
    liveMatches,
    recentResults,
    upcomingSchedule: SCHEDULE_ITEMS.filter((s) => s.status === 'UPCOMING'),
    latestNews: NEWS_ITEMS,
    rankingsPreview: ICC_RANKINGS.men.Teams.T20,
  });
});

router.get('/news', (req: Request, res: Response) => {
  const category = String(req.query.category || '').trim();
  const items = category && category !== 'All Stories'
    ? NEWS_ITEMS.filter((n) => n.category.toLowerCase() === category.toLowerCase())
    : NEWS_ITEMS;
  res.json({ category: category || 'All Stories', news: items.length > 0 ? items : NEWS_ITEMS });
});

router.get('/rankings', (req: Request, res: Response) => {
  const gender = String(req.query.gender || 'men').toLowerCase() === 'women' ? 'women' : 'men';
  res.json({ gender, rankings: ICC_RANKINGS[gender] });
});

const COUNTRY_SQUADS: Record<string, Array<{ name: string; role: string }>> = {
  England: [
    { name: 'Ben Duckett', role: 'BATTER' },
    { name: 'Phil Salt', role: 'WICKET_KEEPER' },
    { name: 'Joe Root', role: 'BATTER' },
    { name: 'Harry Brook', role: 'BATTER' },
    { name: 'Jos Buttler', role: 'WICKET_KEEPER' },
    { name: 'Ben Stokes', role: 'ALL_ROUNDER' },
    { name: 'Liam Livingstone', role: 'ALL_ROUNDER' },
    { name: 'Sam Curran', role: 'ALL_ROUNDER' },
    { name: 'Jofra Archer', role: 'BOWLER' },
    { name: 'Adil Rashid', role: 'BOWLER' },
    { name: 'Mark Wood', role: 'BOWLER' },
  ],
  'South Africa': [
    { name: 'Aiden Markram', role: 'BATTER' },
    { name: 'Quinton de Kock', role: 'WICKET_KEEPER' },
    { name: 'Temba Bavuma', role: 'BATTER' },
    { name: 'Tristan Stubbs', role: 'BATTER' },
    { name: 'Heinrich Klaasen', role: 'WICKET_KEEPER' },
    { name: 'David Miller', role: 'BATTER' },
    { name: 'Marco Jansen', role: 'ALL_ROUNDER' },
    { name: 'Keshav Maharaj', role: 'BOWLER' },
    { name: 'Kagiso Rabada', role: 'BOWLER' },
    { name: 'Anrich Nortje', role: 'BOWLER' },
    { name: 'Tabraiz Shamsi', role: 'BOWLER' },
  ],
  'New Zealand': [
    { name: 'Devon Conway', role: 'WICKET_KEEPER' },
    { name: 'Finn Allen', role: 'BATTER' },
    { name: 'Kane Williamson', role: 'BATTER' },
    { name: 'Rachin Ravindra', role: 'ALL_ROUNDER' },
    { name: 'Daryl Mitchell', role: 'ALL_ROUNDER' },
    { name: 'Glenn Phillips', role: 'ALL_ROUNDER' },
    { name: 'Mitchell Santner', role: 'ALL_ROUNDER' },
    { name: 'Matt Henry', role: 'BOWLER' },
    { name: 'Trent Boult', role: 'BOWLER' },
    { name: 'Lockie Ferguson', role: 'BOWLER' },
    { name: 'Tim Southee', role: 'BOWLER' },
  ],
  Pakistan: [
    { name: 'Saim Ayub', role: 'BATTER' },
    { name: 'Mohammad Rizwan', role: 'WICKET_KEEPER' },
    { name: 'Babar Azam', role: 'BATTER' },
    { name: 'Fakhar Zaman', role: 'BATTER' },
    { name: 'Salman Ali Agha', role: 'ALL_ROUNDER' },
    { name: 'Iftikhar Ahmed', role: 'ALL_ROUNDER' },
    { name: 'Shadab Khan', role: 'ALL_ROUNDER' },
    { name: 'Shaheen Shah Afridi', role: 'BOWLER' },
    { name: 'Naseem Shah', role: 'BOWLER' },
    { name: 'Haris Rauf', role: 'BOWLER' },
    { name: 'Abrar Ahmed', role: 'BOWLER' },
  ],
  'Sri Lanka': [
    { name: 'Pathum Nissanka', role: 'BATTER' },
    { name: 'Kusal Mendis', role: 'WICKET_KEEPER' },
    { name: 'Kamindu Mendis', role: 'ALL_ROUNDER' },
    { name: 'Charith Asalanka', role: 'BATTER' },
    { name: 'Sadeera Samarawickrama', role: 'WICKET_KEEPER' },
    { name: 'Angelo Mathews', role: 'ALL_ROUNDER' },
    { name: 'Wanindu Hasaranga', role: 'ALL_ROUNDER' },
    { name: 'Dunith Wellalage', role: 'ALL_ROUNDER' },
    { name: 'Maheesh Theekshana', role: 'BOWLER' },
    { name: 'Matheesha Pathirana', role: 'BOWLER' },
    { name: 'Dilshan Madushanka', role: 'BOWLER' },
  ],
};

function buildCountryProfileStories(country: string, code: string) {
  return [
    {
      id: `${code}-s1`,
      series: `${country.toUpperCase()} CRICKET TOUR, 2026`,
      title: `${country} fine-tune powerplay and death-over plans ahead of upcoming series`,
      summary: `Coaching staff and senior players from ${country} focused on strike rotation and yorker execution in training.`,
      image: '/images/news-1.svg',
      timeAgo: '1h ago',
    },
    {
      id: `${code}-s2`,
      series: `STATS & ANALYSIS · ${code}`,
      title: `Key match-ups and batting depth powering ${country} across formats`,
      summary: `Data breakdown of ${country}'s middle-overs scoring rate and bowling economy in recent internationals.`,
      image: '/images/news-2.svg',
      timeAgo: '4h ago',
    },
    {
      id: `${code}-s3`,
      series: `TEAM ${country.toUpperCase()}`,
      title: `${country} squad rotation keeps pace attack fresh for busy calendar`,
      summary: `Selectors back emerging all-rounders to strengthen ${country}'s balance in white-ball and Test fixtures.`,
      image: '/images/news-3.svg',
      timeAgo: '1d ago',
    },
  ];
}

router.get('/teams', async (req: Request, res: Response) => {
  const selected = String(req.query.team || '').trim();

  let teamProfile = null;
  if (selected) {
    const dbTeam = await Team.findOne({ where: { name: selected } });
    const dbPlayers = dbTeam
      ? await Player.findAll({
          where: { team_id: dbTeam.id },
          order: [['batting_order', 'ASC']],
        })
      : [];

    const fallbackSquad = COUNTRY_SQUADS[selected] || [
      { name: `${selected} Captain`, role: 'BATTER' },
      { name: `${selected} Opener`, role: 'BATTER' },
      { name: `${selected} Keeper`, role: 'WICKET_KEEPER' },
      { name: `${selected} All-Rounder`, role: 'ALL_ROUNDER' },
      { name: `${selected} Pace Lead`, role: 'BOWLER' },
      { name: `${selected} Spin Lead`, role: 'BOWLER' },
    ];

    const players =
      dbPlayers.length > 0
        ? dbPlayers.map((p) => ({
            id: p.id,
            name: p.name,
            role: p.role,
            battingOrder: p.batting_order,
          }))
        : fallbackSquad.map((p, idx) => ({
            id: idx + 1,
            name: p.name,
            role: p.role,
            battingOrder: idx + 1,
          }));

    const teamInfo = TEST_TEAMS.find((t) => t.name.toLowerCase() === selected.toLowerCase());
    const code = teamInfo?.code || selected.slice(0, 3).toUpperCase();
    const isDemoTeam = selected.toLowerCase() === 'india' || selected.toLowerCase() === 'australia';

    const results = isDemoTeam
      ? await MatchGame.findAll({
          where: { status: 'COMPLETED' },
          order: [['id', 'DESC']],
          limit: 5,
        })
      : [];

    const opponent = code === 'IND' ? 'AUS' : code === 'AUS' ? 'IND' : code === 'ENG' ? 'RSA' : 'IND';

    teamProfile = {
      name: `${selected} National Cricket Team`,
      shortName: code,
      flag: teamInfo?.flag || '🏏',
      players,
      stories: buildCountryProfileStories(selected, code),
      matches: [
        ...(isDemoTeam
          ? [
              {
                id: 'm-live',
                title: 'Demo T20I · Live Now',
                teams: [code, code === 'IND' ? 'AUS' : 'IND'],
                timeText: 'In Progress · Live Match Centre',
                isLive: true,
              },
            ]
          : []),
        {
          id: `${code}-1`,
          title: `1st T20I · ${selected} Series`,
          teams: [code, opponent],
          timeText: 'Upcoming · 13:30 GMT',
          isLive: false,
        },
        {
          id: `${code}-2`,
          title: `2nd ODI · ${selected} Tour`,
          teams: [code, opponent],
          timeText: 'Upcoming · 08:30 GMT',
          isLive: false,
        },
      ],
      results: results.map((r) => ({
        id: r.id,
        cycleNumber: r.cycle_number,
        resultText: r.result_text || 'Completed',
      })),
    };
  }

  res.json({
    selected: selected || null,
    testTeams: TEST_TEAMS,
    associateTeams: ASSOCIATE_TEAMS,
    teamProfile,
  });
});

router.get('/schedule', (_req: Request, res: Response) => {
  res.json({ schedule: SCHEDULE_ITEMS });
});

export default router;
