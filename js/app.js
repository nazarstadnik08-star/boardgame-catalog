const API_URL = 'https://jsonplaceholder.typicode.com/todos?userId=1';
const CARD_COLORS = ['4f46e5', '7c3aed', '38bdf8', 'f59e0b', '10b981'];
const GENRES = ['Стратегія', 'Сімейна', 'Паті-гейм'];
const STORAGE_ERROR_TEXT = 'Збережені ігри недоступні: браузер не дає доступу до сховища (можливо, приватний режим). Зміни не збережуться.';

const DB_NAME = 'BoardGamesDB';
const DB_VERSION = 1;
const STORE_NAME = 'games';

const LEGACY_KEY = 'appItems';
const MIGRATION_FLAG = 'games-migrated';

const ROUTES = [
    { path: '/', name: 'home' },
    { path: '/owned', name: 'owned' },
    { path: '/games/:id', name: 'detail' }
];

function currentPath() {
    return location.hash.slice(1) || '/';
}

function matchRoute(path) {
    const pathParts = path.split('/').filter(Boolean);
    for (const route of ROUTES) {
        const routeParts = route.path.split('/').filter(Boolean);
        if (routeParts.length !== pathParts.length) continue;
        const params = {};
        const isMatch = routeParts.every((part, i) => {
            if (part.startsWith(':')) {
                params[part.slice(1)] = pathParts[i];
                return true;
            }
            return part === pathParts[i];
        });
        if (isMatch) return { name: route.name, params };
    }
    return null;
}

function saveToLocalStorage(items) {
    localStorage.setItem(LEGACY_KEY, JSON.stringify(items));
}

function loadFromLocalStorage() {
    try {
        const raw = localStorage.getItem(LEGACY_KEY);
        return raw ? JSON.parse(raw) : [];
    } catch (error) {
        console.error('Пошкоджені дані в localStorage:', error);
        return [];
    }
}

function openDB() {
    return new Promise((resolve, reject) => {
        if (!('indexedDB' in window)) {
            reject(new Error('IndexedDB недоступна у цьому браузері'));
            return;
        }

        const request = indexedDB.open(DB_NAME, DB_VERSION);

        request.onupgradeneeded = (event) => {
            const db = event.target.result;
            if (!db.objectStoreNames.contains(STORE_NAME)) {
                db.createObjectStore(STORE_NAME, { keyPath: 'id' });
            }
        };
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
    });
}

let dbPromise = null;

function getDB() {
    if (!dbPromise) {
        dbPromise = openDB().catch((error) => {
            dbPromise = null;
            throw error;
        });
    }
    return dbPromise;
}

async function addItem(item) {
    return putItem(item);
}

async function updateItem(item) {
    return putItem(item);
}

async function putItem(item) {
    const db = await getDB();
    return new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).put(item);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
        tx.onabort = () => reject(tx.error);
    });
}

async function getAllItems() {
    const db = await getDB();
    return new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const request = tx.objectStore(STORE_NAME).getAll();
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
    });
}

async function deleteItem(id) {
    const db = await getDB();
    return new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).delete(id);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
        tx.onabort = () => reject(tx.error);
    });
}

async function migrateFromLocalStorage() {
    if (localStorage.getItem(MIGRATION_FLAG) === 'true') {
        return;
    }

    const existing = await getAllItems();
    if (existing.length === 0) {
        const legacy = loadFromLocalStorage().filter(item => item && item.id !== undefined);
        for (const item of legacy) {
            await addItem(item);
        }
    }

    localStorage.setItem(MIGRATION_FLAG, 'true');
}

async function addMissingGames(items) {
    if (items.length === 0) {
        return;
    }

    const existingIds = new Set((await getAllItems()).map(item => item.id));
    for (const item of items) {
        if (!existingIds.has(item.id)) {
            await addItem(item);
        }
    }
}

function mapApiGame(item, index) {
    return {
        id: item.id,
        title: item.title,
        completed: item.completed,
        owned: false,
        duration: null,
        minPlayers: 2,
        maxPlayers: 4 + (index % 3),
        genre: GENRES[index % GENRES.length],
        color: CARD_COLORS[index % CARD_COLORS.length]
    };
}

const GameCard = {
    props: ['id', 'title', 'minPlayers', 'maxPlayers', 'genre', 'description', 'color', 'completed', 'featured'],
    emits: ['filter', 'toggle', 'remove'],
    computed: {
        fitsFour() {
            return 4 >= this.minPlayers && 4 <= this.maxPlayers;
        },
        imageUrl() {
            return `https://placehold.co/600x400/${this.color}/ffffff?text=${encodeURIComponent(this.title)}`;
        }
    },
    template: `
        <article class="game-card" :class="{ fits: fitsFour, 'is-featured': featured }" :data-players="minPlayers + '-' + maxPlayers">
            <div class="card-image-wrapper">
                <img :src="imageUrl" :alt="title">
                <div class="player-badge">👥 {{ minPlayers }}-{{ maxPlayers }} гравців</div>
                <div v-if="featured" class="featured-badge">⭐ Гра дня</div>
            </div>
            <div class="card-content">
                <h3 class="game-title"><a class="game-link" :href="'#/games/' + id">{{ title }}</a></h3>
                <p class="game-description">{{ description }}</p>
                <div class="card-meta">
                    <button type="button" class="genre-badge" @click="$emit('filter', genre)">
                        🏷️ {{ genre }}
                    </button>
                    <button type="button" class="game-status game-status-btn" :class="completed ? 'played' : 'not-played'" @click="$emit('toggle')">
                        {{ completed ? '✅ Вже зіграно' : '🎲 Ще не зіграно' }}
                    </button>
                </div>
                <button type="button" class="delete-btn" @click="$emit('remove')">Видалити</button>
            </div>
        </article>
    `
};

Vue.createApp({
    components: { GameCard },
    data() {
        return {
            games: [],
            path: currentPath(),
            currentPlayers: '',
            selectedGenre: null,
            isLoading: false,
            apiError: '',
            storageError: '',
            formError: '',
            newGame: {
                title: '',
                minPlayers: '',
                maxPlayers: '',
                genre: '',
                duration: ''
            }
        };
    },
    computed: {
        route() {
            return matchRoute(this.path);
        },
        routeName() {
            return this.route ? this.route.name : 'notfound';
        },
        isListView() {
            return this.routeName === 'home' || this.routeName === 'owned';
        },
        detailGame() {
            if (this.routeName !== 'detail') {
                return null;
            }
            return this.games.find(game => String(game.id) === this.route.params.id) || null;
        },
        visibleGames() {
            return this.games.filter(game => {
                const matchesPlayers = this.currentPlayers === ''
                    || (Number(this.currentPlayers) >= game.minPlayers && Number(this.currentPlayers) <= game.maxPlayers);
                const matchesGenre = this.selectedGenre === null || game.genre === this.selectedGenre;
                const matchesOwned = this.routeName !== 'owned' || game.owned === true;
                return matchesPlayers && matchesGenre && matchesOwned;
            });
        },
        featuredId() {
            const unplayed = this.visibleGames.filter(game => !game.completed);
            if (unplayed.length === 0) {
                return null;
            }
            const dayNumber = Math.floor(Date.now() / 86400000);
            return unplayed[dayNumber % unplayed.length].id;
        }
    },
    methods: {
        describe(game) {
            if (game.description) {
                return game.description;
            }
            return game.completed
                ? 'Статус: партію в цю настільну гру вже зіграно.'
                : 'Статус: гра ще в планах, партію не зіграно.';
        },

        onHashChange() {
            this.path = currentPath();
            window.scrollTo(0, 0);
        },

        async init() {
            await this.loadStoredGames();
            await this.refreshGames();
        },

        async refreshGames() {
            this.isLoading = true;
            this.apiError = '';

            let seeds = [];
            try {
                const response = await fetch(API_URL);

                if (!response.ok) {
                    throw new Error(`Сервер відповів кодом ${response.status}`);
                }

                const data = await response.json();
                seeds = data.map(mapApiGame);
            } catch (error) {
                this.apiError = 'Не вдалося оновити каталог з API. Показано збережені ігри.';
                console.error('Помилка завантаження даних:', error);
            }

            await this.loadStoredGames(seeds);
            this.isLoading = false;
        },

        async loadStoredGames(seeds = []) {
            try {
                await migrateFromLocalStorage();
                await addMissingGames(seeds);
            } catch (error) {
                this.reportStorageError(error);
                return;
            }
            await this.reloadFromDB();
        },

        async reloadFromDB() {
            try {
                this.games = await getAllItems();
                this.storageError = '';
            } catch (error) {
                this.reportStorageError(error);
            }
        },

        reportStorageError(error) {
            this.storageError = STORAGE_ERROR_TEXT;
            console.error('Помилка IndexedDB:', error);
        },

        async addGame() {
            this.formError = '';

            const title = this.newGame.title.trim();
            const minPlayers = Number(this.newGame.minPlayers);
            const maxPlayers = Number(this.newGame.maxPlayers);
            const genre = this.newGame.genre;
            const duration = Number(this.newGame.duration) || null;

            if (title === '') {
                this.formError = 'Назва гри не може складатися лише з пробілів';
                return;
            }

            if (minPlayers > maxPlayers) {
                this.formError = 'Мінімальна кількість гравців не може бути більшою за максимальну';
                return;
            }

            try {
                await addItem({
                    id: Date.now(),
                    title,
                    completed: false,
                    owned: false,
                    duration,
                    minPlayers,
                    maxPlayers,
                    genre,
                    description: 'Нову гру додано користувачем. Опис ще не заповнено.',
                    color: '64748b'
                });
            } catch (error) {
                this.formError = 'Не вдалося зберегти гру. Спробуйте ще раз.';
                this.reportStorageError(error);
                return;
            }

            this.newGame = {
                title: '',
                minPlayers: '',
                maxPlayers: '',
                genre: '',
                duration: ''
            };
            await this.reloadFromDB();
        },

        async toggleCompleted(game) {
            try {
                await updateItem({ ...game, completed: !game.completed });
            } catch (error) {
                this.reportStorageError(error);
                return;
            }
            await this.reloadFromDB();
        },

        async toggleOwned(game) {
            try {
                await updateItem({ ...game, owned: !game.owned });
            } catch (error) {
                this.reportStorageError(error);
                return;
            }
            await this.reloadFromDB();
        },

        async deleteGame(game) {
            try {
                await deleteItem(game.id);
            } catch (error) {
                this.reportStorageError(error);
                return;
            }
            await this.reloadFromDB();
            if (this.routeName === 'detail') {
                location.hash = '#/';
            }
        },

        filterByGenre(genre) {
            this.selectedGenre = this.selectedGenre === genre ? null : genre;
        }
    },
    mounted() {
        window.addEventListener('hashchange', this.onHashChange);
        this.init();
    }
}).mount('#app');