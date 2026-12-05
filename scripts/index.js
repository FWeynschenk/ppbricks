import { createApp, reactive } from 'https://unpkg.com/petite-vue@0.2.2/dist/petite-vue.es.js'
import { loadString, loadUrl, setViewerSize, setViewerTheme } from './stlViewer.js?v=20261205'

// cache busting for the showcase files, keep in sync with the ?v= in index.html
const assetVersion = '20261205';

const vals = reactive(JSON.parse(localStorage.getItem('vals')) || {});

// showcase presets only list what differs from these
const showcaseDefaults = {
    Type: 'illegal', Shape: 'rect', TopType: 'studs', BottomType: 'regular', SideType: 'none', StudOffset: 'none',
    Width: 2, Depth: 4, Height: 9.6, FrameHole: 2, CrossWidth: 2, PolySides: 6, BendAngle: 90, Twist: 0,
    StudMissing: 0, StudSeed: 1, HoleAxis: 'x', HoleShape: 'round', TechHoleAlign: 'aligned', BottomSupport: 'none', PlateFit: 'off',
};
// the showcase models are prerendered with these modifiers
const defaultModifiers = {
    studOuterRadiusOffset: 0, studInnerRadiusOffset: 0, studHeight: 1.7,
    tubeOuterRadiusOffset: 0, tubeInnerRadiusOffset: 0, wallThicknessOffset: 0,
};

const buttonStates = {
    default: {
        id: 'default',
        text: "Render Model",
        disabled: false,
        icon: "bi bi-box-arrow-in-down-right fs-1"
    },
    loading: {
        id: 'loading',
        text: "Loading...",
        disabled: true,
        icon: "spinner-border"
    },
    queued: {
        id: 'queued',
        text: "Queued...",
        disabled: true,
        icon: "spinner-border"
    },
    failed: {
        id: 'failed',
        text: "Failed to render model",
        icon: "bi bi-exclamation-circle-fill fs-1"
    },
    download: {
        id: 'download',
        text: "Download STL",
        icon: "bi bi-cloud-arrow-down fs-1",
        disabled: false
    },
    warning: {
        id: 'warning',
        text: "Too many requests from this IP",
        icon: "bi bi-exclamation-circle fs-1",
        disabled: true,
    },
}

createApp({
    vals,
    buttonState: buttonStates.default,
    queuePlace: 0,
    modelName: '',
    model: undefined,
    showcase: [],
    theme: document.documentElement.getAttribute('data-theme') || 'light',
    assetVersion,
    showcaseActive: '',

    // methods
    renderStl() {
        // TODO better name
        fetch('https://bp508.hopto.org:3847', {
            method: 'POST',
            body: JSON.stringify(vals),
            headers: { 'Content-Type': 'application/json' }
        })
            .then(response => response.json())
            .then(data => {
                // queue: 0 means it is being rendered right now, so check for presence rather than truthiness
                if (data.queue !== undefined) {
                    console.log('queue: ', data.queue);
                    this.buttonState = data.queue == 0 ? buttonStates.loading : buttonStates.queued;
                    this.queuePlace = data.queue;
                    // poll again until the server returns the stl
                    setTimeout(() => {
                        if (this.buttonState.id === 'loading' || this.buttonState.id === 'queued') this.renderStl();
                    }, 5000);
                } else if (data.stl) {
                    console.log('stl: ', data.stl.length);
                    loadString(data.stl);
                    this.modelName = data.name;
                    this.model = data.stl;
                    this.buttonState = buttonStates.download;
                }
            }).catch(error => {
                console.log(error);
                this.buttonState = buttonStates.failed;
            });
    },
    downloadStl() {
        const objectUrl = URL.createObjectURL(new Blob([this.model], { type: 'text/stl' }));
        const link = document.createElement('a');
        link.href = objectUrl;
        link.setAttribute('download', `${this.modelName}`);
        document.body.appendChild(link);
        link.click();
    },
    applyTheme(theme) {
        this.theme = theme;
        document.documentElement.setAttribute('data-theme', theme);
        setViewerTheme(theme === 'dark');
    },
    toggleTheme() {
        const theme = this.theme === 'dark' ? 'light' : 'dark';
        try { localStorage.setItem('theme', theme); } catch (e) { }
        this.applyTheme(theme);
    },
    async loadShowcase(item) {
        Object.assign(vals, showcaseDefaults, item.params);
        this.showcaseActive = item.id;
        this.buttonState = buttonStates.loading;
        try {
            const response = await fetch(`showcase/${item.id}.stl?v=${assetVersion}`);
            if (!response.ok) throw new Error(response.status);
            const stl = await response.arrayBuffer();
            loadString(stl);
            this.model = stl;
            this.modelName = `ppbricks-${item.id}.stl`;
            // the prerendered model only matches when the modifiers are untouched, otherwise render it with them
            const untouched = Object.entries(defaultModifiers).every(([k, v]) => vals[k] === undefined || Number(vals[k]) === v);
            this.buttonState = untouched ? buttonStates.download : buttonStates.default;
        } catch (error) {
            console.log(error);
            this.buttonState = buttonStates.default;
        }
        document.getElementById('stlContainer').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    },
    async mainBtnClick() {
        console.log(this.buttonState.id);
        switch (this.buttonState.id) {
            case 'default':
                this.buttonState = buttonStates.loading;
                this.renderStl();
                break;
            case 'loading':
                this.buttonState = buttonStates.failed;
                break;
            case 'failed':
                this.buttonState = buttonStates.default;
                break;
            case 'download':
                this.downloadStl();
                break;
        }
    },

    mounted() {
        window.onbeforeunload = () => {
            console.log("UNLOAD")
            localStorage.setItem('vals', JSON.stringify(vals));
        }
        loadUrl('./models/9089f7a330b6864ddde5b904dfa34b1125cc3ca0.stl');
        function setSTLViewerSize() {
            const container = document.getElementById('stlContainer');
            setViewerSize(container.clientWidth, container.clientHeight);
        }
        window.addEventListener('resize', setSTLViewerSize);
        setSTLViewerSize();

        const tooltipTriggerList = [].slice.call(document.querySelectorAll('[data-bs-toggle="tooltip"]'))
        const tooltipList = tooltipTriggerList.map(function (tooltipTriggerEl) {
            return new bootstrap.Tooltip(tooltipTriggerEl)
        })

        // follow the system setting until the visitor picks a theme themselves
        setViewerTheme(this.theme === 'dark');
        const darkQuery = window.matchMedia('(prefers-color-scheme: dark)');
        const followSystem = () => {
            let saved = null;
            try { saved = localStorage.getItem('theme'); } catch (e) { }
            if (!saved) this.applyTheme(darkQuery.matches ? 'dark' : 'light');
        };
        if (darkQuery.addEventListener) darkQuery.addEventListener('change', followSystem);

        fetch(`showcase/showcase.json?v=${assetVersion}`)
            .then(response => response.json())
            .then(items => { this.showcase = items; })
            .catch(error => console.log(error));
    },

    // inputs
    sliderInput(props) {
        vals[props.name] = vals[props.name] || props.value;
        return {
            $template: '#slider-template',
            name: props.name,
            label: props.label,
            description: props.description,
            min: props.min,
            max: props.max,
            step: props.step,
            // bound to vals so loading a showcase preset updates the inputs
            get value() { return vals[props.name]; },
            set value(v) { vals[props.name] = Number(v); },
            parents: props.parents,
            setVal() {
                this.showcaseActive = '';
                if (this.buttonState.id === 'download') {
                    this.buttonState = buttonStates.default;
                }
            }
        }
    },
    selectInput(props) {
        vals[props.name] = vals[props.name] || props.value;
        return {
            $template: '#select-template',
            name: props.name,
            label: props.label,
            description: props.description,
            options: props.options,
            get value() { return vals[props.name]; },
            set value(v) { vals[props.name] = v; },
            setVal() {
                this.showcaseActive = '';
                if (this.buttonState.id === 'download') {
                    this.buttonState = buttonStates.default;
                }
            }
        }
    }
}).mount()







