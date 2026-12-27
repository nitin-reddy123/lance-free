// Shared domain data: 40 skill features, 6 domains, screening bank, demo seed.
const SKILLS = [
  'Python','JavaScript','React','Node.js','SQL','HTML/CSS','Java','C++',
  'Machine Learning','Deep Learning','Data Analysis','Pandas','TensorFlow','PyTorch','NLP','Computer Vision',
  'UI/UX Design','Figma','Graphic Design','Video Editing','Content Writing','SEO','Digital Marketing','Social Media',
  'Android','Flutter','Firebase','REST APIs','Git/GitHub','Docker','AWS','PostgreSQL',
  'Quantum Computing','Qiskit','Statistics','Excel','Power BI','Cybersecurity','Blockchain','IoT'
];
const DOMAINS = ['Web Development','AI & Machine Learning','Data Science','Design & Media','Mobile & Cloud','Quantum & Emerging Tech'];
const DOMAIN_SKILLS = {
  'Web Development': ['JavaScript','React','Node.js','HTML/CSS','REST APIs','SQL','Git/GitHub','Python'],
  'AI & Machine Learning': ['Python','Machine Learning','Deep Learning','TensorFlow','PyTorch','NLP','Computer Vision','Statistics'],
  'Data Science': ['Python','Data Analysis','Pandas','SQL','Statistics','Excel','Power BI','Machine Learning'],
  'Design & Media': ['UI/UX Design','Figma','Graphic Design','Video Editing','Content Writing','SEO','Digital Marketing','Social Media'],
  'Mobile & Cloud': ['Android','Flutter','Firebase','Java','Docker','AWS','PostgreSQL','REST APIs'],
  'Quantum & Emerging Tech': ['Quantum Computing','Qiskit','Python','Statistics','IoT','Blockchain','Cybersecurity','C++']
};
// Screening bank (answers stay on server)
const QUESTIONS = {
  'Web Development': [
    { q: 'Which hook manages state in a React function component?', options: ['useEffect','useState','useRef only','useMemo only'], answer: 1 },
    { q: 'Which HTTP method is normally used to create a resource?', options: ['GET','DELETE','POST','HEAD'], answer: 2 },
    { q: 'In CSS, which property creates a flexible row/column layout?', options: ['float','display:flex','position:absolute','overflow:hidden'], answer: 1 },
    { q: 'What does SQL JOIN do?', options: ['Deletes rows','Combines rows from tables','Creates an index','Sorts only'], answer: 1 },
    { q: 'Node.js is best described as…', options: ['A browser','A JavaScript runtime','A database','A CSS framework'], answer: 1 }
  ],
  'AI & Machine Learning': [
    { q: 'Overfitting means the model…', options: ['Is too simple','Memorises training data, generalises poorly','Has no data','Trains too fast'], answer: 1 },
    { q: 'Which metric suits imbalanced classification?', options: ['Accuracy only','F1-score','File size','Latency'], answer: 1 },
    { q: 'A neural network layer applies…', options: ['Only sorting','Weights, bias and activation','SQL joins','HTML tags'], answer: 1 },
    { q: 'Train/test split is used to…', options: ['Speed Wi-Fi','Estimate performance on unseen data','Compress images','Avoid labels'], answer: 1 },
    { q: 'NLP deals with…', options: ['Human language text/speech','Only images','Only audio volume','Databases only'], answer: 0 }
  ],
  'Data Science': [
    { q: 'Median is…', options: ['Largest value','Middle value','Sum','Mode always'], answer: 1 },
    { q: 'Pandas DataFrame is…', options: ['A table of rows/columns','A chart type','A server','A font'], answer: 0 },
    { q: 'Correlation measures…', options: ['Causation proof','Strength of linear relationship','File size','Missing rows'], answer: 1 },
    { q: 'Which SQL clause filters groups?', options: ['WHERE','HAVING','ORDER BY','LIMIT'], answer: 1 },
    { q: 'Outliers can…', options: ['Never matter','Skew mean and models','Fix data','Remove bias always'], answer: 1 }
  ],
  'Design & Media': [
    { q: 'Good visual hierarchy helps users…', options: ['Get confused','Scan important content first','Load slower','Avoid text'], answer: 1 },
    { q: 'Figma is mainly used for…', options: ['UI design/prototyping','Databases','Compiling','Hosting'], answer: 0 },
    { q: 'Contrast in design improves…', options: ['Readability','File size','SEO only','Battery'], answer: 0 },
    { q: 'SEO means…', options: ['Search Engine Optimisation','Server Error Output','Social Email Order','Site Export Option'], answer: 0 },
    { q: 'White space in a layout…', options: ['Is wasted always','Improves clarity and focus','Breaks mobile','Hides buttons'], answer: 1 }
  ],
  'Mobile & Cloud': [
    { q: 'Flutter uses which language?', options: ['Dart','Ruby','PHP','Swift only'], answer: 0 },
    { q: 'Docker containers package…', options: ['Only images','App + dependencies','Passwords','Wi-Fi'], answer: 1 },
    { q: 'Firebase provides…', options: ['Backend services like auth/database','Only fonts','Printers','Compilers'], answer: 0 },
    { q: 'AWS EC2 is…', options: ['Virtual servers','Email only','A design tool','A database table'], answer: 0 },
    { q: 'REST APIs commonly exchange…', options: ['JSON','PSD files','MP3 only','DOCX only'], answer: 0 }
  ],
  'Quantum & Emerging Tech': [
    { q: 'A qubit can be in…', options: ['Only 0','Superposition of states','Only text','A file'], answer: 1 },
    { q: 'Qiskit is…', options: ['A quantum computing SDK','A browser','A database','A design app'], answer: 0 },
    { q: 'Entanglement means qubits are…', options: ['Independent always','Correlated in a quantum way','Deleted','Classical bits'], answer: 1 },
    { q: 'IoT devices mainly…', options: ['Sense and communicate data','Print posters','Edit video','Mine only'], answer: 0 },
    { q: 'Blockchain records are…', options: ['Easily edited silently','Append-only and tamper-evident','Stored in RAM only','Images'], answer: 1 }
  ]
};
const DEMO_STUDENTS = [
  ['Aarav Sharma','Web Development',['React','JavaScript','Node.js','HTML/CSS','REST APIs'],92],
  ['Priya Nair','AI & Machine Learning',['Python','Machine Learning','PyTorch','NLP','Statistics'],95],
  ['Rohan Verma','Data Science',['Python','Pandas','SQL','Power BI','Data Analysis'],90],
  ['Sneha Reddy','Design & Media',['UI/UX Design','Figma','Graphic Design','Content Writing'],93],
  ['Kiran Kumar','Mobile & Cloud',['Flutter','Firebase','Android','REST APIs','Git/GitHub'],88],
  ['Ananya Iyer','Quantum & Emerging Tech',['Quantum Computing','Qiskit','Python','Statistics'],91],
  ['Vikram Singh','Web Development',['React','Node.js','PostgreSQL','Docker','JavaScript'],87],
  ['Meera Joshi','AI & Machine Learning',['Python','Deep Learning','TensorFlow','Computer Vision'],94],
  ['Arjun Patel','Data Science',['SQL','Excel','Data Analysis','Python','Statistics'],86],
  ['Divya Menon','Design & Media',['Video Editing','Social Media','SEO','Digital Marketing','Figma'],89],
  ['Nikhil Rao','Mobile & Cloud',['AWS','Docker','Node.js','PostgreSQL','Cybersecurity'],90],
  ['Kavya Das','Web Development',['HTML/CSS','JavaScript','React','Git/GitHub','SEO'],85],
  ['Aditya Kulkarni','AI & Machine Learning',['Machine Learning','Python','SQL','Data Analysis','NLP'],92],
  ['Ishita Bose','Quantum & Emerging Tech',['Qiskit','Python','IoT','Blockchain','C++'],88],
  ['Rahul Yadav','Data Science',['Power BI','Excel','SQL','Python','Pandas'],84]
];
const DEMO_PROJECTS = [
  ['College Fest Website','Build a responsive fest website with event registration and schedule pages.','Web Development',['React','JavaScript','HTML/CSS','REST APIs'],15000,'2 weeks'],
  ['Student Attendance Predictor','ML model to predict attendance risk from past records with a simple dashboard.','AI & Machine Learning',['Python','Machine Learning','Pandas','Statistics'],20000,'3 weeks'],
  ['Sales Dashboard for Local Store','Clean sales data and build an interactive Power BI dashboard.','Data Science',['Power BI','Excel','SQL','Data Analysis'],12000,'10 days'],
  ['Startup Brand Kit','Logo, social media templates and a landing page design in Figma.','Design & Media',['Figma','Graphic Design','UI/UX Design','Social Media'],10000,'1 week'],
  ['Hostel Complaint App','Flutter app with Firebase login for hostel complaints and status tracking.','Mobile & Cloud',['Flutter','Firebase','Android','REST APIs'],25000,'4 weeks'],
  ['Quantum Kernel Study','Reproduce a fidelity quantum kernel clustering experiment in Qiskit and report metrics.','Quantum & Emerging Tech',['Qiskit','Quantum Computing','Python','Statistics'],18000,'3 weeks']
];
module.exports = { SKILLS, DOMAINS, DOMAIN_SKILLS, QUESTIONS, DEMO_STUDENTS, DEMO_PROJECTS };
