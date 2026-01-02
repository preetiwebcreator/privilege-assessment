import React, { useState, useRef, useEffect } from 'react';
import { Radar } from 'react-chartjs-2';
import 'chart.js/auto';
import jsPDF from "jspdf";
import html2canvas from "html2canvas";
import generatePDF from "./utils/pdfGenerator";
import logo from "./assets/Learnbase-Logo.png";

const API_BASE = process.env.REACT_APP_API_BASE || 'http://localhost:5000/api';
const categories = [
  'Wealth', 'Citizenship', 'Indigenous Peoples', 'Skin Colour', 'Gender', 'Sex', 'Sexuality',
  'Persons with Disabilities', 'Neurodiversity', 'Mental Health', 'Language', 'Formal Education', 'Housing', 'Age'
];

const questions = [
  {
    label: 'Which best describes your current wealth status?',
    options: ['Rich', 'Owns property / Middle class', 'Poor']
  },
  {
    label: 'What is your citizenship status?',
    options: ['Citizen', 'Permanent resident / Refugee', 'Undocumented / Stateless']
  },
  {
    label: 'Are you an Indigenous person?',
    options: ['Non-Indigenous', 'Mixed ancestry', 'Indigenous']
  },
  {
    label: 'Which best describes your skin colour?',
    options: ['White', 'Light-skinned POC', 'Dark-skinned POC']
  },
  {
    label: 'Which best describes your gender identity?',
    options: ['Cisgender men', 'Cisgender women / Trans men', 'Trans women / Non-binary']
  },
  {
    label: 'What is your sex assigned at birth?',
    options: ['Male', 'Intersex', 'Female']
  },
  {
    label: 'Which best describes your sexuality?',
    options: ['Heterosexual', 'Bisexual / Pansexual', 'Gay / Lesbian / Queer / Asexual']
  },
  {
    label: 'Do you have a disability?',
    options: ['No', 'Mild/Invisible', 'Significant/Visible']
  },
  {
    label: 'Are you neurodiverse?',
    options: ['No', 'Mild', 'Yes']
  },
  {
    label: 'How is your mental health?',
    options: ['Excellent', 'Occasional issues', 'Chronic/Severe issues']
  },
  {
    label: 'What is your primary language?',
    options: ['Dominant language', 'Bilingual', 'Non-dominant language']
  },
  {
    label: 'What is your highest formal education?',
    options: ['Post-secondary', 'High school', 'No diploma']
  },
  {
    label: 'What is your housing situation?',
    options: ['Homeowner', 'Renter', 'Unhoused / Insecure']
  }
  ,
  {
    label: 'Which best describes your age group?',
    options: ['Middle Aged', 'Youth / Younger Adult', 'Old']
  }
];

function App() {

   const [user_id, setUserId] = useState(null);
  const [ts, setTs] = useState(null);
  const [signature, setSignature] = useState(null);

  const [answers, setAnswers] = useState(Array(categories.length).fill(null));
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);
  const chartRef = useRef();

  const [modalOpen, setModalOpen] = useState(false);
  const [modalCategory, setModalCategory] = useState('');
  const [modalLevel, setModalLevel] = useState(null);
  const [highlightedIndex, setHighlightedIndex] = useState(null);
  const [highlightedLevel, setHighlightedLevel] = useState(null);
  const [currentQ, setCurrentQ] = useState(0);
  const [started, setStarted] = useState(false);
  const [error, setError] = useState('');
  const [windowWidth, setWindowWidth] = useState(typeof window !== 'undefined' ? window.innerWidth : 1024);
  const [runtimeError, setRuntimeError] = useState(null);

  const [paramsData, setParamsData] = useState({
      user_id: null,
      ts: null,
      signature: null,
    });

  const pdfRef = useRef(null);
  const [combinedQA, setCombinedQA] = useState([]);
  const [pdfHtml, setPdfHtml] = useState("");
  const [chartImage, setChartImage] = useState(null);

  const captureChartImage = () => {
    try {
      const chart = chartRef.current;
      if (!chart) return null;

      // Prefer Chart.js helper when available
      if (typeof chart.toBase64Image === 'function') {
        try {
          const img = chart.toBase64Image();
          setChartImage(img);
          return img;
        } catch (e) {
          // fallback to canvas capture below
          console.warn('toBase64Image failed, falling back to canvas capture', e);
        }
      }

      const canvas = chart.canvas || chart;
      if (!canvas || typeof canvas.toDataURL !== 'function') return null;

      const area = chart.chartArea || chart.chartarea || null;
      if (area && typeof area.left === 'number') {
        const left = Math.round(area.left);
        const top = Math.round(area.top);
        const right = Math.round(area.right);
        const bottom = Math.round(area.bottom);
        const width = Math.max(0, right - left);
        const height = Math.max(0, bottom - top);

        if (width > 0 && height > 0) {
          const tmp = document.createElement('canvas');
          tmp.width = width;
          tmp.height = height;
          const ctx = tmp.getContext('2d');
          // drawImage expects source coords in canvas pixel space
          ctx.drawImage(canvas, left, top, width, height, 0, 0, width, height);
          const dataUrl = tmp.toDataURL('image/png');
          setChartImage(dataUrl);
          return dataUrl;
        }
      }

      const dataUrl = canvas.toDataURL('image/png');
      setChartImage(dataUrl);
      return dataUrl;
    } catch (err) {
      console.error('Chart capture error:', err);
      return null;
    }
  };



  const handleDownload = async () => {
    // Fetch previous data, update chart, and capture its image inside fetchPreviousGraph
    const result = await fetchPreviousGraph();
    const img = result && result.chartImage ? result.chartImage : null;

    const el = pdfRef.current;
    let previousDisplay = null;
    try {
      if (el) {
        previousDisplay = el.style && el.style.display ? el.style.display : null;
        // Make the element visible so html2canvas can render it
        el.style.display = 'block';
        el.style.position = 'absolute';
        el.style.left = '-9999px';

      }

      // Wait 3 seconds to allow DOM updates and image loading
      await new Promise((res) => setTimeout(res, 3000));

      await generatePDF(pdfRef);
    } finally {
      // restore previous display state
      if (el) el.style.display = previousDisplay || 'none';
    }
  };


  useEffect(() => {
    const query = new URLSearchParams(window.location.search);

    const uid = query.get("user_id");
    const ts = query.get("ts");
    const sig = query.get("signature");

    console.log("Received params:", { uid, ts, sig });

    setParamsData({
      user_id: uid,
      ts,
      signature: sig,
    });
  }, []);


  useEffect(() => {
    const onResize = () => setWindowWidth(window.innerWidth);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // Global error handlers to catch runtime errors and show a helpful overlay
  useEffect(() => {
    const onError = (message, source, lineno, colno, err) => {
      try {
        const text = err && err.stack ? err.stack.toString() : String(message);
        console.error('Runtime error captured', text);
        setRuntimeError(text);
      } catch (e) {
        setRuntimeError(String(message));
      }
      // Returning false allows the default handler as well
      return false;
    };
    const onRejection = (ev) => {
      try {
        const text = ev && ev.reason ? (ev.reason.stack || String(ev.reason)) : 'Unhandled promise rejection';
        console.error('Unhandled rejection', text);
        setRuntimeError(text);
      } catch (e) {
        setRuntimeError('Unhandled promise rejection');
      }
    };
    window.addEventListener('error', onError);
    window.addEventListener('unhandledrejection', onRejection);
    return () => {
      window.removeEventListener('error', onError);
      window.removeEventListener('unhandledrejection', onRejection);
    };
  }, []);

  // Scale-to-fit behavior: use a fixed base width for the framed area and scale down
  // when the viewport is narrower than the base. This preserves layout proportions.
  const BASE_WIDTH = 1200; // design width (px)
  const BASE_HEIGHT = Math.round((BASE_WIDTH * 9) / 16); // 16:9 base height
  // Allow an embedding page to request a different width via URL param `embedWidth`
  const getEmbedWidth = () => {
    if (typeof window === "undefined") return null; // FIX 🔥

    try {
      const params = new URLSearchParams(window.location.search);
      const raw = params.get('embedWidth') || params.get('w');
      const parsed = parseInt(raw, 10);
      if (!Number.isNaN(parsed) && parsed > 200) return parsed;
    } catch (e) {}

    return null;
  };

  const embedWidth = getEmbedWidth();
  const baseWidthForScale = embedWidth || BASE_WIDTH;
  const wrapperMaxWidth = embedWidth || BASE_WIDTH;

  // Shuffle options once when the app mounts so order is randomized per session
  const [shuffledOptions, setShuffledOptions] = useState(null);
  useEffect(() => {
    const shuffle = (arr) => {
      const a = arr.slice();
      for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
      }
      return a;
    };
    const s = questions.map((q) => q.options.map((opt, idx) => ({ opt, idx })));
    const shuffled = s.map(opts => shuffle(opts));
    setShuffledOptions(shuffled);
  }, []);

  const handleChange = (idx, value) => {
    const newAnswers = [...answers];
    newAnswers[idx] = parseInt(value);
    setAnswers(newAnswers);
    if (error) setError('');
  };

  const handleSubmit = async (e) => {
    if (e && e.preventDefault) e.preventDefault();
    // Ensure all questions answered before final submit
    if (answers.some(a => a === null)) {
      setError('Please select an answer before continuing.');
      return;
    }
    setLoading(true);
    try {

          const query = new URLSearchParams(window.location.search);

          const wp_user_id = query.get("user_id");
          const ts = query.get("ts");
          const signature = query.get("signature");

          console.log("Received params:", { wp_user_id, ts, signature });

      // Create signature: HMAC(user_id + email + ts)
      //const signature = secret;

      const payload = {
        answers,
        user_id: 1, //wp_user_id,
        ts: ts,
        signature: signature,
      };

      const res = await fetch(`${API_BASE}/results`, {
	      method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const text = await res.text().catch(() => 'Server error');
        setError('Submission failed: ' + (text || res.statusText || 'Unknown error'));
        return;
      }
      setSubmitted(true);
    } catch (err) {
      console.error('Submit error', err);
      setError('Network error while submitting answers.');
    } finally {
      setLoading(false);
    }
  };

  const handleReset = () => {
    setAnswers(Array(categories.length).fill(null));
    setSubmitted(false);
    setCurrentQ(0);
  };

  // Validate and advance to the next question. Prevent moving forward if an error exists.
  const goNext = () => {
    if (error) return; // don't advance while there's an unresolved error
    if (answers[currentQ] == null) {
      setError('Please select an answer before continuing.');
      return;
    }
    setError('');
    setCurrentQ(currentQ + 1);
  };
  const currentAnswer = answers[currentQ];
  // Labels: include a dummy intro axis when not started
  const labels = !started ? ['Intro Dummy', ...categories] : categories;

  // Prepare dynamic point colors so we can highlight a clicked node
  const level1Colors = labels.map((_, idx) => (
    highlightedIndex === (!started ? idx - 1 : idx) && highlightedLevel === 1 ? '#00aaff' : 'rgba(230,81,0,0.9)'
  ));
  const level2Colors = labels.map((_, idx) => (
    highlightedIndex === (!started ? idx - 1 : idx) && highlightedLevel === 2 ? '#00aaff' : 'rgba(255,179,0,0.9)'
  ));
  const level3Colors = labels.map((_, idx) => (
    highlightedIndex === (!started ? idx - 1 : idx) && highlightedLevel === 3 ? '#00aaff' : 'rgba(255,224,130,0.95)'
  ));

  const introPlugin = {
    id: 'introHighlight',
    afterDraw: (chart) => {
      if (started) return;
      try {
        const scale = chart.scales.r;
        const ctx = chart.ctx;
        const cx = scale.xCenter;
        const cy = scale.yCenter;
        const radius = scale.drawingArea;
        const len = labels.length;
        const step = (Math.PI * 2) / len;
        // angle for first label (top = -PI/2)
        const angle = -Math.PI / 2;
        const start = angle - step / 2;
        const end = angle + step / 2;
        ctx.save();
        ctx.fillStyle = 'rgba(255,100,160,0.08)';
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.arc(cx, cy, radius, start, end);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      } catch (e) {
        // ignore drawing errors
      }
    }
  };

  // Build datasets dynamically so we can hide the level rings on the intro
  const userDataset = {
    label: 'Your Privilege Profile',
    data: (!started ? [3, ...answers] : answers.map(a => a || 0)),
    backgroundColor: 'rgba(255, 99, 132, 0.15)',
    borderColor: 'rgba(255, 99, 132, 1)',
    borderWidth: 2,
    pointBackgroundColor: (!started ? ['#ff5aa7', ...answers.map(a => a === 3 ? '#ffe082' : a === 2 ? '#ffb300' : a === 1 ? '#e65100' : '#999')] : answers.map(a => a === 3 ? '#ffe082' : a === 2 ? '#ffb300' : a === 1 ? '#e65100' : '#999')),
    pointRadius: (!started ? [8, ...answers.map(a => (a ? 4 : 0))] : answers.map(a => (a ? 4 : 0))),
    pointHoverRadius: 6,
  };

  const levelDatasets = [
    {
      label: 'Level 1 (Low)',
      data: labels.map(() => 1),
      borderWidth: 1,
      borderColor: 'rgba(230,81,0,0.2)',
      backgroundColor: 'rgba(0,0,0,0)',
      pointBackgroundColor: level1Colors,
      pointRadius: 0,
      pointHoverRadius: 0,
      fill: false,
    },
    {
      label: 'Level 2 (Mid)',
      data: labels.map(() => 2),
      borderWidth: 1,
      borderColor: 'rgba(255,179,0,0.2)',
      backgroundColor: 'rgba(0,0,0,0)',
      pointBackgroundColor: level2Colors,
      pointRadius: 0,
      pointHoverRadius: 0,
      fill: false,
    },
    {
      label: 'Level 3 (High)',
      data: labels.map(() => 3),
      borderWidth: 1,
      borderColor: 'rgba(255,224,130,0.2)',
      backgroundColor: 'rgba(0,0,0,0)',
      pointBackgroundColor: level3Colors,
      pointRadius: 0,
      pointHoverRadius: 0,
      fill: false,
    }
  ];

  const datasets = !started ? [userDataset] : [...levelDatasets, userDataset];

  const data = { labels, datasets };

  // Responsive point-label sizing to avoid label clipping around the radar
  const pointLabelSize = windowWidth < 700 ? 10 : 12;
  const pointLabelPadding = 10;

  const options = {
    responsive: true,
    maintainAspectRatio: false,
    layout: { padding: 8 },
    plugins: {
      legend: { labels: { font: { size: 14 } }, display: started },
    },
    scales: {
      r: {
        min: 1,
        max: 3,
        ticks: { stepSize: 1, font: { size: 12 }, color: '#222', display: false },
        pointLabels: { font: { size: pointLabelSize }, color: '#111', padding: pointLabelPadding }
      }
    }
  };

  // Determine chart height from URL params for embedding flexibility.
  // Supported params: chartHeight, height, h (in pixels). Falls back to 420.
  const getChartHeight = () => {
    try {
      const params = new URLSearchParams(window.location.search);
      const raw = params.get('chartHeight') || params.get('height') || params.get('h');
      const parsed = parseInt(raw, 10);
      if (!Number.isNaN(parsed) && parsed > 100) return parsed;
    } catch (e) {
      // ignore and fall back
    }
    return 420;
  };
  const chartHeight = getChartHeight();

  // Radar container sizing: make the chart fluid inside its column so it scales
  // with available space. On mobile use a reduced height; on desktop allow the
  // container to fill its column with a minimum height to keep proportions.
  const radarBoxStyle = windowWidth < 700
    ? { width: '100%', height: 320, display: 'flex', alignItems: 'center', justifyContent: 'center' }
    : { width: '100%', height: 250, minHeight: 420, display: 'flex', alignItems: 'center', justifyContent: 'center' };

  // Intro layout spacing — reduce gap and inner padding on small screens
  const introGap = windowWidth < 700 ? 12 : 24;
  const introTextPadding = windowWidth < 700 ? '16px 12px' : '6% 4%';

  // Descriptions for each category at levels 1..3 (1=Low, 3=High)
  const descriptions = {
    Wealth: ['Poor', 'Owns property / Middle class', 'Rich'],
    Citizenship: ['Undocumented / Stateless', 'Permanent resident / Refugee', 'Citizen'],
    'Indigenous Peoples': ['Indigenous', 'Mixed ancestry', 'Non-Indigenous'],
    'Skin Colour': ['Dark-skinned POC', 'Light-skinned POC', 'White'],
    Gender: ['Trans women / Non-binary', 'Cisgender women / Trans men', 'Cisgender men'],
    Sex: ['Female', 'Intersex', 'Male'],
    Sexuality: ['Gay / Lesbian / Queer / Asexual', 'Bisexual / Pansexual', 'Heterosexual'],
    'Persons with Disabilities': ['Significant/Visible', 'Mild/Invisible', 'No'],
    Neurodiversity: ['Yes', 'Mild', 'No'],
    'Mental Health': ['Chronic/Severe issues', 'Occasional issues', 'Excellent'],
    Language: ['Non-dominant language', 'Bilingual', 'Dominant language'],
      'Formal Education': ['No diploma', 'High school', 'Post-secondary'],
      Housing: ['Unhoused / Insecure', 'Renter', 'Homeowner'],
      Age: ['Old', 'Youth / Younger Adult', 'Middle Aged']
  };

  const handleChartClick = (...args) => {
    // react-chartjs-2 onClick may pass (event) or (event, elements, chart)
    const evt = args && args[0] ? (args[0].native || args[0]) : undefined;
    const chart = chartRef.current;
    if (!chart || !evt) return;
    const points = chart.getElementsAtEventForMode(evt, 'nearest', { intersect: true }, true);
    if (!points || points.length === 0) return;
    const first = points[0];
    const datasetIndex = first.datasetIndex; // 0..3 where 0..2 are level datasets, 3 is user
    const dataIndex = first.index; // category index
    // Only react to clicks on the level datasets (0..2) or user points (3)
    let level = null;
    if (datasetIndex <= 2) {
      level = datasetIndex + 1; // level datasets mapped 0->1,1->2,2->3
    } else if (datasetIndex === 3) {
      const val = answers[dataIndex] || 0;
      if (val >= 1 && val <= 3) level = val;
    }
    const category = categories[dataIndex];
    if (level) {
      setHighlightedIndex(dataIndex);
      setHighlightedLevel(level);
      setModalCategory(category);
      setModalLevel(level);
      setModalOpen(true);
    }
  };

  const fetchPreviousGraph = async (overrideChartImage) => {
    try {
      const res = await fetch(
      `${API_BASE}/results/previous?user_id=1&ts=${paramsData.ts}&signature=${paramsData.signature}`
        // `${API_BASE}/results/previous?user_id=${paramsData.user_id}&ts=${paramsData.ts}&signature=${paramsData.signature}`
      );

      if (!res.ok) {
        const txt = await res.text().catch(() => res.statusText || 'Server error');
        throw new Error("Failed to fetch previous graph data: " + txt);
      }

      // Guard against HTML or non-JSON responses (e.g. 404 HTML page)
      const contentType = (res.headers.get('content-type') || '').toLowerCase();
      let data;
      if (contentType.includes('application/json')) {
        data = await res.json();
      } else {
        const text = await res.text().catch(() => '');
       // console.error('fetchPreviousGraph: expected JSON but received:', text.slice(0, 200));
        throw new Error('Invalid JSON response from server');
      }

      setAnswers(data.answers);

      // Map all questions with answers. Stored answers are 1..3, map to options 0..2
      const mappedQA = questions.map((q, i) => {
        const raw = data.answers[i];
        const index = Number(raw);
        const optIndex = Number.isFinite(index) && !Number.isNaN(index) ? index - 1 : -1;
        const answerText = optIndex >= 0 && optIndex < q.options.length ? q.options[optIndex] : "No answer";
        return {
          question: q.label,
          answer: answerText
        };
      });

      setCombinedQA(mappedQA);

      // Wait 3 seconds for the chart to re-render with the new answers, then capture it
      await new Promise((res) => setTimeout(res, 3000));
      const captured = captureChartImage();

      // Build HTML for PDF
      const htmlContent = mappedQA
        .map(
          (qa, i) => `
          <div style="margin-bottom:16px; font-size:16px; page-break-inside:avoid;">
            <strong style="font-size:16px;">${i + 1}. ${qa.question}</strong><br/>
            <span style="color:#444; font-size:16px;">Answer: ${qa.answer}</span>
          </div>
        `
        )
        .join("");

      const finalHtml = `
        <div style="padding:30px; font-family:Arial; color:#111; width:100%; box-sizing:border-box; background:#ffffff; margin:0;">
          <h2 style="margin:0 0 12px 0; font-size:24px; line-height:1.2; font-weight:bold;">Privilege Wheel Self-Assessment Report</h2>
          <div id="graph-image" style="width:100%; margin:20px 0; text-align:center;">
            <img src="${overrideChartImage || captured || chartImage}" alt="Chart Preview" style="width:100%; height:auto; display:inline-block; max-width:100%; object-fit:contain;" />
          </div>
          <h4 style="margin:20px 0 15px 0; font-size:18px; line-height:1.2; font-weight:bold;">Your Answers</h4>
          <div style="font-size:16px; line-height:1.6;">
            ${htmlContent}
          </div>
        </div>
      `;

      setPdfHtml(finalHtml); // This is what you will send to PDF

      return { data, chartImage: (overrideChartImage || captured || chartImage) };

    } catch (error) {
      console.error(error);
    }
  };


  useEffect(() => {
    fetchPreviousGraph();
  }, []);

    // -------------------
  // Radar Chart Data
  // -------------------

  const chartData = {
    labels: questions.map((q) => q.label),
    datasets: [
      {
        label: "User Score",
        data: answers.map((a) => Number(a)),
        borderColor: "#1c7ed6",
        backgroundColor: "rgba(28, 126, 214, 0.2)",
        borderWidth: 2,
      },
    ],
  };

  const openInNewTab = (pdfHtml) => {
  const newTab = window.open("", "_blank");
  newTab.document.write(`
    <html>
      <head><title>Preview</title></head>
      <body>${pdfHtml}</body>
    </html>
  `);
  newTab.document.close();
};

 const year = new Date().getFullYear(); 
  return (
  <div>
    <div style={{ width: '100%', display: 'flex', justifyContent: 'center', padding: 20 }}>
      {runtimeError && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.6)', zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}>
          <div style={{ maxWidth: 900, width: '100%', background: '#fff', borderRadius: 8, padding: 20, boxSizing: 'border-box', boxShadow: '0 8px 24px rgba(0,0,0,0.3)' }}>
            <h2 style={{ marginTop: 0 }}>An error occurred</h2>
            <p style={{ color: '#374151' }}>A runtime error occurred while rendering the app. The error details are shown below — please paste them if you need help debugging.</p>
            <pre style={{ maxHeight: 300, overflow: 'auto', background: '#f8f9fb', padding: 12, borderRadius: 6, color: '#111' }}>{runtimeError}</pre>
            <div style={{ display: 'flex', gap: 12, marginTop: 12, justifyContent: 'flex-end' }}>
              <button onClick={() => { navigator.clipboard && navigator.clipboard.writeText(runtimeError); }} style={{ padding: '8px 12px', borderRadius: 6 }}>Copy</button>
              <button onClick={() => window.location.reload()} style={{ padding: '8px 12px', borderRadius: 6 }}>Reload</button>
            </div>
          </div>
        </div>
      )}
      <div style={{ width: '100%', maxWidth: wrapperMaxWidth, boxSizing: 'border-box', margin: '0 auto', padding: 8 }}>
        <div style={{ 
          display: 'flex', 
          justifyContent: 'space-between',
          alignItems: 'center'
        }}>
          <h1 style={{ marginTop: 0, fontSize: '18px' }}>
            Privilege Wheel Self-Assessment
          </h1>

          <img src={logo} alt="Logo" width="100" />

        </div>

        <div style={{ width: '100%', height: BASE_HEIGHT, padding: 16, boxSizing: 'border-box', border: '1px solid #eee', borderRadius: 8, overflow: 'auto', background: '#fff', display: 'flex', flexDirection: 'column', minHeight: 0 }}>
          <div style={{ padding: 16 }}>
            {!started ? (
              <div style={{ display: 'flex', flexDirection: windowWidth < 700 ? 'column' : 'row', gap: introGap, alignItems: 'flex-start' }}>
                <div style={{ flex: windowWidth < 700 ? '0 0 auto' : '0 0 45%', display: 'flex', alignItems: 'center', justifyContent: 'center', width: '100%', height: '100%' }}>
                  <div style={radarBoxStyle}>
                    <div style={{ width: '100%', height: '100%' }}>
                      <Radar ref={chartRef} data={data} options={options} plugins={[introPlugin]} onClick={handleChartClick} />
                    </div>
                  </div>
                </div>
                <div style={{ flex: '1 1 55%', padding: introTextPadding, boxSizing: 'border-box' }}>
                  <h2 style={{ marginTop: 0, color: '#16325c' }}>The Wheel of Privilege and Power</h2>
                  <p style={{ color: '#334155' }}>The Wheel of Privilege and Power is a tool for understanding how different aspects of our identity affect our access to resources, opportunities, and power in society.</p>
                  <p style={{ fontWeight: 700, color: '#0f1724' }}>The guiding principle: The further from the centre, the more privilege you have.</p>
                  <p style={{ color: '#334155' }}>This self-assessment will help you visualize privilege profile across {categories.length} different categories. Answer from your own perspective to gain a visual insight into your position within various social structures.</p>
                  <div style={{ marginTop: 20 }}>
                  <button onClick={() => { setStarted(true); setCurrentQ(0); }} style={{ width: '100%', padding: '14px 18px', background: '#070717', color: '#fff', border: 'none', borderRadius: 10, fontSize: 16 }}>Start Privilege Assessment</button>
                  
                <button onClick={handleDownload} style={{
                    width: '100%',
                    margin: '10px 0px 0px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                    justifyContent: 'center',
                    padding: '12px 16px',
                    borderRadius: 10,
                    border: '1px solid #e6e6e9',
                    background: '#fff'
                  }}>
                  Download Previous Report
                </button>
                  <div
                      id="pdf-content"
                      ref={pdfRef}
                      style={{ display: 'none',  padding: "20px 0" }}
                      dangerouslySetInnerHTML={{ __html: pdfHtml }}
                    />
                  </div>
                </div>
              </div>
            ) : !submitted ? (
              <div style={{ maxWidth: 760, margin: '0 auto', padding: '8px 12px' }}>
                <header style={{ textAlign: 'center', marginBottom: 18 }}>
                  <h1 style={{ margin: 0, fontSize: 28, color: '#16325c' }}>Privilege Assessment</h1>
                  <div style={{ marginTop: 8, color: '#6b7280' }}>Question {currentQ + 1} of {questions.length}</div>
                  <div style={{ marginTop: 12, height: 8, background: '#e9eef6', borderRadius: 8, overflow: 'hidden' }}>
                    <div style={{ height: '100%', width: `${Math.round(((currentQ + 1) / questions.length) * 100)}%`, background: '#1e6fff', borderRadius: 8 }} />
                  </div>
                </header>

                <section style={{ marginTop: 20 }}>
                  {error && (
                    <div role="alert" style={{ border: '1px solid #f5c6cb', background: '#fff1f2', color: '#842029', padding: '12px 16px', borderRadius: 8, marginBottom: 14, display: 'flex', gap: 10, alignItems: 'center' }}>
                      <span style={{ width: 20, height: 20, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', borderRadius: 10, background: '#f8d7da', color: '#842029', fontWeight: 700 }}>!</span>
                      <div>{error}</div>
                    </div>
                  )}
                  <div style={{ color: '#1e6fff', fontWeight: 600, marginBottom: 8 }}>{categories[currentQ]}</div>
                  <h2 style={{ fontSize: 18, margin: '6px 0 16px', color: '#030303ff' }}>{questions[currentQ].label}</h2>

                  <form aria-labelledby={`question-${currentQ}`}>
                    {(shuffledOptions ? shuffledOptions[currentQ] : questions[currentQ].options.map((opt, idx) => ({ opt, idx }))).map(({ opt, idx }, renderIdx) => {
                      const val = 3 - idx;
                      const checked = answers[currentQ] === val;
                      return (
                        <label key={renderIdx} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '12px 8px', borderRadius: 8, border: checked ? '1px solid #cfe0ff' : '1px solid transparent', background: checked ? '#f7fbff' : 'transparent', marginBottom: 12, cursor: 'pointer' }}>
                          <input
                            type="radio"
                            name={`q${currentQ}`}
                            value={val}
                            checked={checked}
                            onChange={e => handleChange(currentQ, e.target.value)}
                            style={{ width: 20, height: 20, margin: 0 }}
                          />
                          <span style={{ fontSize: 16 }}>{opt}</span>
                        </label>
                      );
                    })}
                  </form>

                  <div style={{ display: 'flex', justifyContent: 'center', gap: 12, marginTop: 20 }}>
                    <button
                      onClick={() => { if (currentQ > 0) setCurrentQ(currentQ - 1); }}
                      disabled={currentQ === 0}
                      style={{
                        padding: '10px 18px', borderRadius: 10, border: '1px solid #e6e6e6', background: currentQ === 0 ? '#fff' : '#fff', color: currentQ === 0 ? '#9aa3b2' : '#0b1220', boxShadow: 'none'
                      }}
                    >
                      ‹ Previous
                    </button>

                    {currentQ < questions.length - 1 ? (
                      <button
                        onClick={goNext}
                        disabled={loading || currentAnswer == null}
                        style={{ padding: '10px 18px', borderRadius: 12, border: 'none', background: '#0b1230', color: '#fff', opacity: (loading || currentAnswer == null) ? 0.52 : 1, cursor: (loading || currentAnswer == null) ? 'not-allowed' : 'pointer' }}
                      >
                        Next ›
                      </button>
                    ) : (
                      <button onClick={handleSubmit} disabled={loading || !!error} style={{ padding: '10px 18px', borderRadius: 12, border: 'none', background: '#0b1230', color: '#fff' }}>{loading ? 'Submitting...' : 'Next'}</button>
                    )}
                  </div>
                </section>
              </div>
            ) : (
              <div style={{ display: 'flex', gap: 24, alignItems: 'stretch' }}>
                <div style={{ flex: '1 1 70%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <div style={radarBoxStyle}>
                    <Radar ref={chartRef} data={data} options={{ ...options, plugins: { ...options.plugins, legend: { display: false } }, elements: { line: { borderWidth: 3, tension: 0.4 }, point: { radius: 6 } }, scales: { r: { ...options.scales.r, pointLabels: { font: { size: pointLabelSize }, color: '#4b5563', padding: pointLabelPadding } } } }} plugins={[introPlugin]} onClick={handleChartClick} />
                  </div>
                </div>
                <div style={{ flex: '0 0 28%', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'flex-start', paddingTop: 40, boxSizing: 'border-box' }}>
                  <p style={{ color: '#2563eb', textAlign: 'center', margin: 0 }}> Click here to download your privileged assessment report</p>
                  <div style={{ marginTop: 18, width: '100%', display: 'flex', flexDirection: 'column', gap: 12 }}>
                    <button onClick={async () => {
                      try {
                        const chart = chartRef.current;
                        if (!chart) return;
                        // captureChartImage will crop to chartArea when possible
                        const url = captureChartImage() || (chart.toBase64Image && chart.toBase64Image());
                        const a = document.createElement('a');
                        a.href = url;
                        a.download = 'privilege-graph.png';
                        document.body.appendChild(a);
                        a.click();
                        a.remove();
                      } catch (e) {
                        console.error('Download failed', e);
                      }
                    }} style={{ display: 'flex', alignItems: 'center', gap: 8, justifyContent: 'center', padding: '12px 16px', borderRadius: 10, border: '1px solid #e6e6e9', background: '#fff' }}>
                      <span style={{ fontSize: 18 }}>⬇</span>
                      <span>Download Report</span>
                    </button>
                    <button onClick={handleReset} style={{ display: 'flex', alignItems: 'center', gap: 8, justifyContent: 'center', padding: '12px 16px', borderRadius: 10, border: '1px solid #e6e6e9', background: '#fff' }}>
                      <span style={{ fontSize: 18 }}>↺</span>
                      <span>Retake Quiz</span>
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
        <div style={{ textAlign: "center" }}>
          © {year} LearnBase. All rights reserved.
        </div>
      </div>
      
    </div>
  </div>
  );
}

export default App;


