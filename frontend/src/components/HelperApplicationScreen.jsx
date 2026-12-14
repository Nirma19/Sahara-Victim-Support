import { apiFetch } from '../api.js';
import React, { useState } from 'react';
import { UserCheck, Shield, Lock, Copy, Check, Search, AlertCircle, Clock, CheckCircle, XCircle, Loader2, FileBadge, ArrowLeft, Eye, EyeOff, ChevronDown, ChevronUp } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

// ─── Indian States and Union Territories (36 Total) ───────────────────────────
const INDIAN_STATES_AND_UTS = [
  'Andaman and Nicobar Islands',
  'Andhra Pradesh',
  'Arunachal Pradesh',
  'Assam',
  'Bihar',
  'Chandigarh',
  'Chhattisgarh',
  'Dadra and Nagar Haveli and Daman and Diu',
  'Delhi',
  'Goa',
  'Gujarat',
  'Haryana',
  'Himachal Pradesh',
  'Jammu and Kashmir',
  'Jharkhand',
  'Karnataka',
  'Kerala',
  'Ladakh',
  'Lakshadweep',
  'Madhya Pradesh',
  'Maharashtra',
  'Manipur',
  'Meghalaya',
  'Mizoram',
  'Nagaland',
  'Odisha',
  'Puducherry',
  'Punjab',
  'Rajasthan',
  'Sikkim',
  'Tamil Nadu',
  'Telangana',
  'Tripura',
  'Uttar Pradesh',
  'Uttarakhand',
  'West Bengal',
];

// ─── Major Cities Mapping for State Suggestions ──────────────────────────────
const STATE_CITIES = {
  'Andaman and Nicobar Islands': ['Port Blair'],
  'Andhra Pradesh': ['Visakhapatnam', 'Vijayawada', 'Guntur', 'Nellore', 'Kurnool', 'Tirupati', 'Kakinada', 'Rajahmundry', 'Kadapa', 'Anantapur'],
  'Arunachal Pradesh': ['Itanagar', 'Naharlagun', 'Pasighat', 'Tawang', 'Ziro'],
  'Assam': ['Guwahati', 'Silchar', 'Dibrugarh', 'Jorhat', 'Nagaon', 'Tinsukia', 'Tezpur'],
  'Bihar': ['Patna', 'Gaya', 'Bhagalpur', 'Muzaffarpur', 'Purnia', 'Darbhanga', 'Bihar Sharif', 'Arrah', 'Begusarai'],
  'Chandigarh': ['Chandigarh'],
  'Chhattisgarh': ['Raipur', 'Bhilai', 'Bilaspur', 'Korba', 'Durg', 'Rajnandgaon', 'Jagdalpur'],
  'Dadra and Nagar Haveli and Daman and Diu': ['Daman', 'Diu', 'Silvassa'],
  'Delhi': ['New Delhi', 'North Delhi', 'South Delhi', 'East Delhi', 'West Delhi', 'Central Delhi', 'Dwarka', 'Rohini', 'Connaught Place'],
  'Goa': ['Panaji', 'Margao', 'Vasco da Gama', 'Mapusa', 'Ponda'],
  'Gujarat': ['Ahmedabad', 'Surat', 'Vadodara', 'Rajkot', 'Bhavnagar', 'Jamnagar', 'Gandhinagar', 'Junagadh', 'Anand', 'Navsari'],
  'Haryana': ['Gurugram', 'Faridabad', 'Panipat', 'Ambala', 'Yamunanagar', 'Rohtak', 'Hisar', 'Karnal', 'Sonipat', 'Panchkula'],
  'Himachal Pradesh': ['Shimla', 'Dharamshala', 'Mandi', 'Solan', 'Kullu', 'Manali', 'Baddi'],
  'Jammu and Kashmir': ['Srinagar', 'Jammu', 'Anantnag', 'Baramulla', 'Udhampur', 'Kathua', 'Sopore'],
  'Jharkhand': ['Ranchi', 'Jamshedpur', 'Dhanbad', 'Bokaro', 'Deoghar', 'Hazaribagh', 'Giridih'],
  'Karnataka': ['Bengaluru', 'Mysuru', 'Mangaluru', 'Hubballi-Dharwad', 'Belagavi', 'Kalaburagi', 'Davangere', 'Ballari', 'Shivamogga', 'Tumakuru'],
  'Kerala': ['Thiruvananthapuram', 'Kochi', 'Kozhikode', 'Thrissur', 'Kollam', 'Palakkad', 'Alappuzha', 'Kannur', 'Kottayam', 'Malappuram'],
  'Ladakh': ['Leh', 'Kargil'],
  'Lakshadweep': ['Kavaratti', 'Agatti', 'Amini', 'Andrott'],
  'Madhya Pradesh': ['Indore', 'Bhopal', 'Jabalpur', 'Gwalior', 'Ujjain', 'Sagar', 'Dewas', 'Satna', 'Ratlam', 'Rewa'],
  'Maharashtra': ['Mumbai', 'Pune', 'Nagpur', 'Thane', 'Nashik', 'Chhatrapati Sambhajinagar', 'Navi Mumbai', 'Solapur', 'Kolhapur', 'Amravati', 'Nanded'],
  'Manipur': ['Imphal', 'Churachandpur', 'Thoubal', 'Kakching'],
  'Meghalaya': ['Shillong', 'Tura', 'Jowai', 'Nongpoh'],
  'Mizoram': ['Aizawl', 'Lunglei', 'Champhai', 'Serchhip'],
  'Nagaland': ['Kohima', 'Dimapur', 'Mokokchung', 'Tuensang'],
  'Odisha': ['Bhubaneswar', 'Cuttack', 'Rourkela', 'Berhampur', 'Sambalpur', 'Puri', 'Balasore', 'Bhadrak'],
  'Puducherry': ['Puducherry', 'Karaikal', 'Ozhukarai', 'Mahe', 'Yanam'],
  'Punjab': ['Ludhiana', 'Amritsar', 'Jalandhar', 'Patiala', 'Bathinda', 'Mohali', 'Hoshiarpur', 'Batala', 'Pathankot'],
  'Rajasthan': ['Jaipur', 'Jodhpur', 'Kota', 'Bikaner', 'Ajmer', 'Udaipur', 'Bhilwara', 'Alwar', 'Bharatpur', 'Sikar'],
  'Sikkim': ['Gangtok', 'Namchi', 'Gyalshing', 'Mangan'],
  'Tamil Nadu': ['Chennai', 'Coimbatore', 'Madurai', 'Tiruchirappalli', 'Salem', 'Tiruppur', 'Erode', 'Vellore', 'Thoothukudi', 'Tirunelveli'],
  'Telangana': ['Hyderabad', 'Warangal', 'Nizamabad', 'Khammam', 'Karimnagar', 'Ramagundam', 'Mahbubnagar', 'Nalgonda'],
  'Tripura': ['Agartala', 'Dharmanagar', 'Udaipur', 'Kailashahar'],
  'Uttar Pradesh': ['Lucknow', 'Kanpur', 'Varanasi', 'Agra', 'Noida', 'Greater Noida', 'Prayagraj', 'Ghaziabad', 'Meerut', 'Bareilly', 'Aligarh', 'Moradabad', 'Gorakhpur', 'Mathura'],
  'Uttarakhand': ['Dehradun', 'Haridwar', 'Roorkee', 'Haldwani', 'Rudrapur', 'Rishikesh', 'Nainital'],
  'West Bengal': ['Kolkata', 'Howrah', 'Siliguri', 'Durgapur', 'Asansol', 'Bardhaman', 'Malda', 'Kharagpur', 'Habra'],
};

// ─── Credential Configurations & Field Metadata ───────────────────────────────
const CREDENTIAL_CONFIGS = {
  'Bar Council Enrolment': {
    label: 'Bar Council enrolment number',
    placeholder: 'e.g. MAH/1234/2020',
    hint: 'Enter it exactly as printed on your enrolment certificate. Format varies by State Bar Council.',
    specialties: ['Legal Aid', 'Cybercrime Specialist'],
    defaultSpecialty: 'Legal Aid',
  },
  'Psychology/Counseling Registration': {
    label: 'Registration number',
    placeholder: 'e.g. RCI/12345/2021',
    hint: 'e.g. your RCI registration number. No registration? Choose Other and describe your qualification.',
    specialties: ['Trauma Counselor'],
    defaultSpecialty: 'Trauma Counselor',
  },
  'NGO Registration': {
    label: 'NGO registration number',
    placeholder: 'e.g. MH/2021/0123456',
    hint: 'Society, trust or Section 8 registration number, or your NGO Darpan ID.',
    specialties: ['Emergency Shelter & Advocacy'],
    defaultSpecialty: 'Emergency Shelter & Advocacy',
  },
  'Cybersecurity/Forensics Certification': {
    label: 'Certificate number',
    placeholder: 'e.g. CERT-CYB-8819',
    hint: 'As printed on your certificate.',
    specialties: ['Cybercrime Specialist'],
    defaultSpecialty: 'Cybercrime Specialist',
  },
  'Other': {
    label: 'Credential number',
    placeholder: 'e.g. License / Certificate ID',
    hint: '',
    specialties: [],
    defaultSpecialty: '',
  },
};

const CREDENTIAL_TYPES = [
  'Bar Council Enrolment',
  'Psychology/Counseling Registration',
  'NGO Registration',
  'Cybersecurity/Forensics Certification',
  'Other',
];

export default function HelperApplicationScreen() {
  const navigate = useNavigate();

  // Form State
  const [formData, setFormData] = useState({
    name: '',
    credential_type: 'Bar Council Enrolment',
    other_credential: '',
    credential_number: '',
    specialty: 'Legal Aid',
    other_specialty: '',
    languages: '',
    state: '',
    city: '',
  });

  // Username state
  const [username, setUsername] = useState('');
  const [usernameError, setUsernameError] = useState('');

  // Password state — never persisted outside this component
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [passwordError, setPasswordError] = useState('');

  // Code of Conduct
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [conductExpanded, setConductExpanded] = useState(false);

  const [credNumError, setCredNumError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [applyError, setApplyError] = useState('');
  const [submittedApp, setSubmittedApp] = useState(null); // { username, status }

  // Status Check State
  const [statusUsername, setStatusUsername] = useState('');
  const [statusPassword, setStatusPassword] = useState('');
  const [showStatusPassword, setShowStatusPassword] = useState(false);
  const [checkingStatus, setCheckingStatus] = useState(false);
  const [statusResult, setStatusResult] = useState(null); // { status } or null
  const [statusError, setStatusError] = useState('');

  // Copy state
  const [copied, setCopied] = useState(false);

  // Username validation
  const validateUsername = (val) => {
    if (!val) return 'Please choose a username.';
    if (val.length < 4) return 'Username must be at least 4 characters.';
    if (val.length > 30) return 'Username must be 30 characters or fewer.';
    if (!/^[a-z0-9_.]+$/.test(val)) return 'Only lowercase letters, digits, underscore or dot are allowed.';
    return '';
  };

  // Password validation
  const validatePasswords = (pw, cpw) => {
    if (!pw) return 'Please create a password.';
    if (pw.length < 10) return 'Password must be at least 10 characters.';
    if (pw.length > 100) return 'Password must be 100 characters or fewer.';
    if (pw !== cpw) return 'Passwords do not match.';
    return '';
  };

  // Validate Credential Number
  const validateCredentialNumber = (value) => {
    const trimmed = (value || '').trim();
    if (!trimmed) {
      return 'Credential number is required.';
    }
    if (trimmed.length < 4 || trimmed.length > 40) {
      return 'Credential number must be between 4 and 40 characters.';
    }
    if (!/\d/.test(trimmed)) {
      return 'Credential number must include at least one digit.';
    }
    if (!/^[A-Za-z0-9 /.-]+$/.test(trimmed)) {
      return 'Only letters, digits, spaces, and / - . , are allowed.';
    }
    return '';
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));

    if (name === 'credential_number') {
      if (credNumError) {
        setCredNumError(validateCredentialNumber(value));
      }
    }
  };

  const handleCredentialNumberBlur = (e) => {
    const err = validateCredentialNumber(e.target.value);
    setCredNumError(err);
  };

  const handleCredentialTypeChange = (e) => {
    const newType = e.target.value;
    const config = CREDENTIAL_CONFIGS[newType];
    setFormData((prev) => ({
      ...prev,
      credential_type: newType,
      specialty: newType === 'Other' ? prev.other_specialty : config.defaultSpecialty,
    }));
    setCredNumError('');
  };

  const handleStateChange = (e) => {
    const newState = e.target.value;
    setFormData((prev) => ({
      ...prev,
      state: newState,
      // Keep existing city or allow datalist to suggest new cities
    }));
  };

  const handleApplySubmit = async (e) => {
    e.preventDefault();
    setApplyError('');

    // 1. Full Name check
    if (!formData.name.trim()) {
      setApplyError('Please enter your full name.');
      return;
    }

    // 2. Credential Type check
    let resolvedCredentialType = formData.credential_type;
    if (formData.credential_type === 'Other') {
      const otherCred = formData.other_credential.trim();
      if (!otherCred || otherCred.length < 3 || otherCred.length > 60) {
        setApplyError('Please describe your credential (between 3 and 60 characters).');
        return;
      }
      resolvedCredentialType = `Other: ${otherCred}`;
    }

    // 3. Credential Number check
    const credErr = validateCredentialNumber(formData.credential_number);
    if (credErr) {
      setCredNumError(credErr);
      setApplyError(credErr);
      return;
    }

    // 4. Specialty check
    let resolvedSpecialty = formData.specialty;
    if (formData.credential_type === 'Other') {
      const otherSpec = formData.other_specialty.trim();
      if (!otherSpec || otherSpec.length < 2 || otherSpec.length > 60) {
        setApplyError('Please type your specialty (between 2 and 60 characters).');
        return;
      }
      resolvedSpecialty = otherSpec;
    } else if (!resolvedSpecialty) {
      setApplyError('Please select a specialty.');
      return;
    }

    // 5. Languages check
    if (!formData.languages.trim()) {
      setApplyError('Please specify the languages you speak (e.g. English, Hindi).');
      return;
    }

    // 6. Location check
    if (!formData.state.trim()) {
      setApplyError('Please select your State or Union Territory.');
      return;
    }
    if (!formData.city.trim()) {
      setApplyError('Please enter your City.');
      return;
    }

    // 7. Username check
    const unErr = validateUsername(username);
    if (unErr) {
      setUsernameError(unErr);
      setApplyError(unErr);
      return;
    }

    // 8. Password check
    const pwErr = validatePasswords(password, confirmPassword);
    if (pwErr) {
      setPasswordError(pwErr);
      setApplyError(pwErr);
      return;
    }

    // 9. Terms check
    if (!acceptedTerms) {
      setApplyError('You must agree to the Helper Code of Conduct before submitting.');
      return;
    }

    setSubmitting(true);

    const payload = {
      name: formData.name.trim(),
      credential_type: resolvedCredentialType,
      credential_number: formData.credential_number.trim(),
      specialty: resolvedSpecialty,
      languages: formData.languages.trim(),
      state: formData.state.trim(),
      city: formData.city.trim(),
      username: username.trim(),
      password,
      accepted_terms: true,
    };

    try {
      const response = await apiFetch('/api/helper/apply', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        const detailMsg = errData.detail || `Server error (${response.status})`;
        // Surface username-taken error under the username field
        if (response.status === 409 && detailMsg.toLowerCase().includes('username')) {
          setUsernameError(detailMsg);
        }
        setApplyError(detailMsg);
        setSubmitting(false);
        return;
      }

      const data = await response.json();
      // Clear sensitive state immediately after successful submit
      setPassword('');
      setConfirmPassword('');
      setAcceptedTerms(false);
      // Store username for confirmation screen
      setSubmittedApp({ ...data, username: username.trim() });
      setUsername('');
    } catch (err) {
      setApplyError(err.message || 'Failed to submit application. Please check your connection and try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCheckStatus = async (e) => {
    if (e) e.preventDefault();
    setStatusError('');
    setStatusResult(null);

    if (!statusUsername.trim()) {
      setStatusError('Please enter your username.');
      return;
    }
    if (!statusPassword) {
      setStatusError('Please enter your password.');
      return;
    }

    setCheckingStatus(true);

    try {
      const response = await apiFetch('/api/helper/status', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: statusUsername.trim(), password: statusPassword }),
      });

      if (response.status === 401) {
        setStatusError('Invalid username or password.');
        return;
      }

      if (response.status === 429) {
        const errData = await response.json().catch(() => ({}));
        setStatusError(errData.detail || 'Too many attempts. Please try again later.');
        return;
      }

      if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        throw new Error(errData.detail || `Server error (${response.status})`);
      }

      const data = await response.json();
      setStatusResult(data);
    } catch (err) {
      setStatusError(err.message || 'Failed to retrieve application status. Please try again.');
    } finally {
      setCheckingStatus(false);
    }
  };

  const copyToClipboard = (text) => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const renderStatusBadge = (status) => {
    switch (status) {
      case 'pending':
        return (
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', padding: '0.85rem 1.1rem', borderRadius: '10px', background: 'rgba(245, 158, 11, 0.12)', border: '1px solid rgba(245, 158, 11, 0.3)', color: '#fbbf24' }}>
            <Clock size={22} />
            <div>
              <div style={{ fontWeight: '700', fontSize: '0.98rem' }}>Pending Review</div>
              <div style={{ fontSize: '0.82rem', opacity: 0.9 }}>Your application has been received and is under manual review by our team.</div>
            </div>
          </div>
        );
      case 'verified':
        return (
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', padding: '0.85rem 1.1rem', borderRadius: '10px', background: 'rgba(16, 185, 129, 0.12)', border: '1px solid rgba(16, 185, 129, 0.3)', color: '#34d399' }}>
            <CheckCircle size={22} />
            <div>
              <div style={{ fontWeight: '700', fontSize: '0.98rem' }}>Verified Specialist</div>
              <div style={{ fontSize: '0.82rem', opacity: 0.9 }}>Congratulations! Your application is approved and you are now active as a verified helper.</div>
            </div>
          </div>
        );
      case 'rejected':
        return (
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', padding: '0.85rem 1.1rem', borderRadius: '10px', background: 'rgba(239, 68, 68, 0.12)', border: '1px solid rgba(239, 68, 68, 0.3)', color: '#f87171' }}>
            <XCircle size={22} />
            <div>
              <div style={{ fontWeight: '700', fontSize: '0.98rem' }}>Application Rejected</div>
              <div style={{ fontSize: '0.82rem', opacity: 0.9 }}>This application was not approved. If you believe this is an error, please reach out to admin support.</div>
            </div>
          </div>
        );
      default:
        return (
          <div style={{ fontSize: '0.9rem', color: 'var(--text-secondary)' }}>
            Status: <strong>{status}</strong>
          </div>
        );
    }
  };

  const currentConfig = CREDENTIAL_CONFIGS[formData.credential_type] || CREDENTIAL_CONFIGS['Other'];
  const suggestedCities = STATE_CITIES[formData.state] || [];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.75rem', maxWidth: '840px', margin: '0 auto' }}>
      
      {/* Header Banner */}
      <div className="glass-card" style={{ padding: '1.75rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '1rem', marginBottom: '0.5rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
            <div style={{ background: 'rgba(99, 102, 241, 0.15)', padding: '0.6rem', borderRadius: '12px', border: '1px solid rgba(99, 102, 241, 0.3)', display: 'flex' }}>
              <UserCheck size={26} color="var(--accent-primary)" />
            </div>
            <div>
              <h1 style={{ fontSize: '1.45rem', fontWeight: '800', color: 'var(--text-primary)' }}>
                Become a Sahara Verified Helper
              </h1>
              <p style={{ fontSize: '0.86rem', color: 'var(--text-secondary)' }}>
                Join our network of verified legal aid professionals, counselors, and cybercrime specialists.
              </p>
            </div>
          </div>

          <button
            onClick={() => navigate('/')}
            className="btn-secondary"
            style={{ padding: '0.45rem 0.9rem', fontSize: '0.82rem' }}
          >
            <ArrowLeft size={14} /> Back to Main Site
          </button>
        </div>
      </div>

      {/* Primary Application Area */}
      {!submittedApp ? (
        <div className="glass-card" style={{ padding: '1.75rem' }}>
          
          {/* Privacy Note Required by Spec */}
          <div
            style={{
              display: 'flex',
              alignItems: 'flex-start',
              gap: '0.75rem',
              background: 'rgba(99, 102, 241, 0.08)',
              border: '1px solid rgba(99, 102, 241, 0.25)',
              borderRadius: '12px',
              padding: '1rem 1.15rem',
              marginBottom: '1.5rem',
              color: 'var(--text-primary)',
              fontSize: '0.88rem',
              lineHeight: 1.5,
            }}
          >
            <Lock size={20} color="var(--accent-primary)" style={{ flexShrink: 0, marginTop: '2px' }} />
            <div>
              <strong style={{ color: 'var(--accent-primary)', display: 'block', marginBottom: '0.15rem', fontSize: '0.9rem' }}>
                Privacy & Confidentiality Notice
              </strong>
              Your name, credential details, location and the IP address used to submit this application are visible only to Sahara administrators. They are never shown to people seeking help, and may be shared with law enforcement on a lawful request.
            </div>
          </div>

          {/* Form Title */}
          <h2 style={{ fontSize: '1.15rem', fontWeight: '700', color: 'var(--text-primary)', marginBottom: '1.25rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <FileBadge size={20} color="var(--accent-primary)" /> Helper Credential Application
          </h2>

          {/* Application Form */}
          <form onSubmit={handleApplySubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1.15rem' }}>
            
            {/* Full Name */}
            <div>
              <label style={{ display: 'block', fontSize: '0.86rem', fontWeight: '600', color: 'var(--text-secondary)', marginBottom: '0.4rem' }}>
                Full Name <span style={{ color: 'var(--accent-sos)' }}>*</span>
              </label>
              <input data-gramm="false" data-gramm_editor="false" data-enable-grammarly="false"
                type="text"
                name="name"
                value={formData.name}
                onChange={handleInputChange}
                placeholder="e.g. Adv. Rajesh Sharma"
                required
                style={{
                  width: '100%',
                  background: 'var(--bg-input)',
                  border: '1px solid var(--border-subtle)',
                  borderRadius: '8px',
                  padding: '0.7rem 0.9rem',
                  color: 'var(--text-primary)',
                  fontSize: '0.9rem',
                  outline: 'none',
                }}
              />
            </div>

            {/* Credential Type & Optional "What is your credential?" if Other */}
            <div style={{ display: 'grid', gridTemplateColumns: formData.credential_type === 'Other' ? 'repeat(auto-fit, minmax(240px, 1fr))' : '1fr', gap: '1rem' }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.86rem', fontWeight: '600', color: 'var(--text-secondary)', marginBottom: '0.4rem' }}>
                  Credential Type <span style={{ color: 'var(--accent-sos)' }}>*</span>
                </label>
                <select
                  name="credential_type"
                  value={formData.credential_type}
                  onChange={handleCredentialTypeChange}
                  style={{
                    width: '100%',
                    background: 'var(--bg-input)',
                    border: '1px solid var(--border-subtle)',
                    borderRadius: '8px',
                    padding: '0.7rem 0.9rem',
                    color: 'var(--text-primary)',
                    fontSize: '0.9rem',
                    outline: 'none',
                  }}
                >
                  {CREDENTIAL_TYPES.map((type) => (
                    <option key={type} value={type}>{type}</option>
                  ))}
                </select>
              </div>

              {formData.credential_type === 'Other' && (
                <div>
                  <label style={{ display: 'block', fontSize: '0.86rem', fontWeight: '600', color: 'var(--text-secondary)', marginBottom: '0.4rem' }}>
                    What is your credential? <span style={{ color: 'var(--accent-sos)' }}>*</span>
                  </label>
                  <input data-gramm="false" data-gramm_editor="false" data-enable-grammarly="false"
                    type="text"
                    name="other_credential"
                    value={formData.other_credential}
                    onChange={handleInputChange}
                    placeholder="e.g. Certified Social Worker, Mediator"
                    required
                    style={{
                      width: '100%',
                      background: 'var(--bg-input)',
                      border: '1px solid var(--border-subtle)',
                      borderRadius: '8px',
                      padding: '0.7rem 0.9rem',
                      color: 'var(--text-primary)',
                      fontSize: '0.9rem',
                      outline: 'none',
                    }}
                  />
                  <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '0.35rem' }}>
                    3 to 60 characters, required.
                  </p>
                </div>
              )}
            </div>

            {/* Credential Number with Dynamic Label & Hint */}
            <div>
              <label style={{ display: 'block', fontSize: '0.86rem', fontWeight: '600', color: 'var(--text-secondary)', marginBottom: '0.4rem' }}>
                {currentConfig.label} <span style={{ color: 'var(--accent-sos)' }}>*</span>
              </label>
              <input data-gramm="false" data-gramm_editor="false" data-enable-grammarly="false"
                type="text"
                name="credential_number"
                value={formData.credential_number}
                onChange={handleInputChange}
                onBlur={handleCredentialNumberBlur}
                placeholder={currentConfig.placeholder}
                required
                style={{
                  width: '100%',
                  background: 'var(--bg-input)',
                  border: credNumError ? '1px solid #ef4444' : '1px solid var(--border-subtle)',
                  borderRadius: '8px',
                  padding: '0.7rem 0.9rem',
                  color: 'var(--text-primary)',
                  fontSize: '0.9rem',
                  outline: 'none',
                }}
              />
              {currentConfig.hint && (
                <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '0.35rem', lineHeight: 1.4 }}>
                  {currentConfig.hint}
                </p>
              )}
              {credNumError && (
                <p style={{ color: '#f87171', fontSize: '0.82rem', marginTop: '0.35rem', fontWeight: '500' }}>
                  ⚠ {credNumError}
                </p>
              )}
            </div>

            {/* Specialty & Languages */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '1rem' }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.86rem', fontWeight: '600', color: 'var(--text-secondary)', marginBottom: '0.4rem' }}>
                  Primary Specialty <span style={{ color: 'var(--accent-sos)' }}>*</span>
                </label>
                {formData.credential_type === 'Other' ? (
                  <>
                    <input data-gramm="false" data-gramm_editor="false" data-enable-grammarly="false"
                      type="text"
                      name="other_specialty"
                      value={formData.other_specialty}
                      onChange={handleInputChange}
                      placeholder="Type your specialty (e.g. Crisis Support)"
                      required
                      style={{
                        width: '100%',
                        background: 'var(--bg-input)',
                        border: '1px solid var(--border-subtle)',
                        borderRadius: '8px',
                        padding: '0.7rem 0.9rem',
                        color: 'var(--text-primary)',
                        fontSize: '0.9rem',
                        outline: 'none',
                      }}
                    />
                    <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '0.35rem' }}>
                      Required for custom credential type.
                    </p>
                  </>
                ) : (
                  <select
                    name="specialty"
                    value={formData.specialty}
                    onChange={handleInputChange}
                    style={{
                      width: '100%',
                      background: 'var(--bg-input)',
                      border: '1px solid var(--border-subtle)',
                      borderRadius: '8px',
                      padding: '0.7rem 0.9rem',
                      color: 'var(--text-primary)',
                      fontSize: '0.9rem',
                      outline: 'none',
                    }}
                  >
                    {currentConfig.specialties.map((spec) => (
                      <option key={spec} value={spec}>{spec}</option>
                    ))}
                  </select>
                )}
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.86rem', fontWeight: '600', color: 'var(--text-secondary)', marginBottom: '0.4rem' }}>
                  Languages Spoken <span style={{ color: 'var(--accent-sos)' }}>*</span>
                </label>
                <input data-gramm="false" data-gramm_editor="false" data-enable-grammarly="false"
                  type="text"
                  name="languages"
                  value={formData.languages}
                  onChange={handleInputChange}
                  placeholder='e.g. "English, Hindi"'
                  required
                  style={{
                    width: '100%',
                    background: 'var(--bg-input)',
                    border: '1px solid var(--border-subtle)',
                    borderRadius: '8px',
                    padding: '0.7rem 0.9rem',
                    color: 'var(--text-primary)',
                    fontSize: '0.9rem',
                    outline: 'none',
                  }}
                />
              </div>
            </div>

            {/* Location: State Dropdown first, then City with suggestions datalist */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '1rem' }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.86rem', fontWeight: '600', color: 'var(--text-secondary)', marginBottom: '0.4rem' }}>
                  State / Union Territory <span style={{ color: 'var(--accent-sos)' }}>*</span>
                </label>
                <select
                  name="state"
                  value={formData.state}
                  onChange={handleStateChange}
                  required
                  style={{
                    width: '100%',
                    background: 'var(--bg-input)',
                    border: '1px solid var(--border-subtle)',
                    borderRadius: '8px',
                    padding: '0.7rem 0.9rem',
                    color: 'var(--text-primary)',
                    fontSize: '0.9rem',
                    outline: 'none',
                  }}
                >
                  <option value="">-- Select State or UT --</option>
                  {INDIAN_STATES_AND_UTS.map((st) => (
                    <option key={st} value={st}>{st}</option>
                  ))}
                </select>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.86rem', fontWeight: '600', color: 'var(--text-secondary)', marginBottom: '0.4rem' }}>
                  City <span style={{ color: 'var(--accent-sos)' }}>*</span>
                </label>
                <input data-gramm="false" data-gramm_editor="false" data-enable-grammarly="false"
                  type="text"
                  name="city"
                  list="city-suggestions"
                  value={formData.city}
                  onChange={handleInputChange}
                  placeholder={formData.state ? `e.g. ${suggestedCities[0] || 'Mumbai'}` : 'Type your city'}
                  required
                  style={{
                    width: '100%',
                    background: 'var(--bg-input)',
                    border: '1px solid var(--border-subtle)',
                    borderRadius: '8px',
                    padding: '0.7rem 0.9rem',
                    color: 'var(--text-primary)',
                    fontSize: '0.9rem',
                    outline: 'none',
                  }}
                />
                <datalist id="city-suggestions">
                  {suggestedCities.map((c) => (
                    <option key={c} value={c} />
                  ))}
                </datalist>
                {formData.state && suggestedCities.length > 0 && (
                  <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '0.35rem' }}>
                    Type your city or choose from suggested cities in {formData.state}.
                  </p>
                )}
              </div>
            </div>

            {/* Username Field */}
            <div>
              <label style={{ display: 'block', fontSize: '0.86rem', fontWeight: '600', color: 'var(--text-secondary)', marginBottom: '0.4rem' }}>
                Choose a username <span style={{ color: 'var(--accent-sos)' }}>*</span>
              </label>
              <input data-gramm="false" data-gramm_editor="false" data-enable-grammarly="false"
                type="text"
                value={username}
                onChange={(e) => {
                  const lower = e.target.value.toLowerCase();
                  setUsername(lower);
                  if (usernameError) setUsernameError(validateUsername(lower));
                }}
                onBlur={() => setUsernameError(validateUsername(username))}
                placeholder="e.g. calm_owl_21"
                autoComplete="username"
                required
                style={{
                  width: '100%',
                  background: 'var(--bg-input)',
                  border: usernameError ? '1px solid #ef4444' : '1px solid var(--border-subtle)',
                  borderRadius: '8px',
                  padding: '0.7rem 0.9rem',
                  color: 'var(--text-primary)',
                  fontSize: '0.9rem',
                  outline: 'none',
                }}
              />
              <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '0.35rem', lineHeight: 1.4 }}>
                This is what you will type to log in. Pick something that does not reveal your real name, for example <code style={{ fontFamily: 'monospace' }}>calm_owl_21</code>. It is never shown to people seeking help.
              </p>
              {usernameError && (
                <p style={{ color: '#f87171', fontSize: '0.82rem', marginTop: '0.35rem', fontWeight: '500' }}>
                  ⚠ {usernameError}
                </p>
              )}
            </div>

            {/* Password Fields */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '1rem' }}>
              {/* Create a password */}
              <div>
                <label style={{ display: 'block', fontSize: '0.86rem', fontWeight: '600', color: 'var(--text-secondary)', marginBottom: '0.4rem' }}>
                  Create a password <span style={{ color: 'var(--accent-sos)' }}>*</span>
                </label>
                <div style={{ position: 'relative' }}>
                  <input data-gramm="false" data-gramm_editor="false" data-enable-grammarly="false"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (passwordError) setPasswordError(validatePasswords(e.target.value, confirmPassword));
                    }}
                    onBlur={() => setPasswordError(validatePasswords(password, confirmPassword))}
                    placeholder="Minimum 10 characters"
                    autoComplete="new-password"
                    required
                    style={{
                      width: '100%',
                      background: 'var(--bg-input)',
                      border: passwordError ? '1px solid #ef4444' : '1px solid var(--border-subtle)',
                      borderRadius: '8px',
                      padding: '0.7rem 2.5rem 0.7rem 0.9rem',
                      color: 'var(--text-primary)',
                      fontSize: '0.9rem',
                      outline: 'none',
                      boxSizing: 'border-box',
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((p) => !p)}
                    title={showPassword ? 'Hide password' : 'Show password'}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    style={{
                      position: 'absolute',
                      right: '0.65rem',
                      top: '50%',
                      transform: 'translateY(-50%)',
                      background: 'none',
                      border: 'none',
                      color: 'var(--text-secondary)',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      padding: '0.25rem',
                      borderRadius: '4px',
                    }}
                  >
                    {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                  </button>
                </div>
              </div>

              {/* Confirm password */}
              <div>
                <label style={{ display: 'block', fontSize: '0.86rem', fontWeight: '600', color: 'var(--text-secondary)', marginBottom: '0.4rem' }}>
                  Confirm password <span style={{ color: 'var(--accent-sos)' }}>*</span>
                </label>
                <div style={{ position: 'relative' }}>
                  <input data-gramm="false" data-gramm_editor="false" data-enable-grammarly="false"
                    type={showConfirmPassword ? 'text' : 'password'}
                    value={confirmPassword}
                    onChange={(e) => {
                      setConfirmPassword(e.target.value);
                      if (passwordError) setPasswordError(validatePasswords(password, e.target.value));
                    }}
                    onBlur={() => setPasswordError(validatePasswords(password, confirmPassword))}
                    placeholder="Re-enter your password"
                    autoComplete="new-password"
                    required
                    style={{
                      width: '100%',
                      background: 'var(--bg-input)',
                      border: passwordError ? '1px solid #ef4444' : '1px solid var(--border-subtle)',
                      borderRadius: '8px',
                      padding: '0.7rem 2.5rem 0.7rem 0.9rem',
                      color: 'var(--text-primary)',
                      fontSize: '0.9rem',
                      outline: 'none',
                      boxSizing: 'border-box',
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword((p) => !p)}
                    title={showConfirmPassword ? 'Hide password' : 'Show password'}
                    aria-label={showConfirmPassword ? 'Hide password' : 'Show password'}
                    style={{
                      position: 'absolute',
                      right: '0.65rem',
                      top: '50%',
                      transform: 'translateY(-50%)',
                      background: 'none',
                      border: 'none',
                      color: 'var(--text-secondary)',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      padding: '0.25rem',
                      borderRadius: '4px',
                    }}
                  >
                    {showConfirmPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                  </button>
                </div>
              </div>
            </div>

            {/* Inline password error */}
            {passwordError && (
              <p style={{ color: '#f87171', fontSize: '0.82rem', marginTop: '-0.25rem', fontWeight: '500' }}>
                ⚠ {passwordError}
              </p>
            )}

            {/* Password note */}
            <p style={{ fontSize: '0.83rem', color: 'var(--text-muted)', lineHeight: 1.5, marginTop: '-0.1rem' }}>
              You will log in with your username and this password once you are approved. We cannot recover a lost password, so keep it safe.
            </p>

            {/* Code of Conduct */}
            <div
              style={{
                background: 'rgba(99, 102, 241, 0.06)',
                border: '1px solid rgba(99, 102, 241, 0.2)',
                borderRadius: '10px',
                padding: '1rem 1.1rem',
              }}
            >
              {/* Expandable link */}
              <button
                type="button"
                onClick={() => setConductExpanded((x) => !x)}
                style={{
                  background: 'none',
                  border: 'none',
                  color: 'var(--accent-primary)',
                  fontSize: '0.86rem',
                  fontWeight: '600',
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.3rem',
                  padding: 0,
                  marginBottom: conductExpanded ? '0.85rem' : 0,
                  textDecoration: 'underline dotted',
                  textUnderlineOffset: '3px',
                }}
              >
                Read the Code of Conduct
                {conductExpanded ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
              </button>

              {conductExpanded && (
                <ul
                  style={{
                    margin: '0 0 0.9rem 0',
                    paddingLeft: '1.25rem',
                    fontSize: '0.84rem',
                    color: 'var(--text-secondary)',
                    lineHeight: 1.6,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '0.3rem',
                  }}
                >
                  <li>I will never ask a person for money, fees or gifts.</li>
                  <li>I will never ask for photos, or for personal details such as address or workplace.</li>
                  <li>I will not share my phone number or links, or ask someone to continue on WhatsApp or other apps.</li>
                  <li>I will not meet anyone in person through this platform.</li>
                  <li>If a person tells me about abuse of a child, the law may require me to report it to the police or Childline, and I will do so.</li>
                  <li>I will keep conversations confidential, except where the law requires me to report.</li>
                  <li>I understand that my messages may be reviewed if they are flagged or reported, and that my access can be removed at any time.</li>
                </ul>
              )}

              {/* Checkbox */}
              <label
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: '0.65rem',
                  cursor: 'pointer',
                  fontSize: '0.88rem',
                  color: 'var(--text-primary)',
                  fontWeight: '500',
                  lineHeight: 1.4,
                }}
              >
                <input data-gramm="false" data-gramm_editor="false" data-enable-grammarly="false"
                  type="checkbox"
                  checked={acceptedTerms}
                  onChange={(e) => setAcceptedTerms(e.target.checked)}
                  style={{ marginTop: '2px', accentColor: 'var(--accent-primary)', width: '16px', height: '16px', flexShrink: 0, cursor: 'pointer' }}
                />
                I agree to the Helper Code of Conduct
              </label>
            </div>

            {/* Submit Button */}
            <div style={{ marginTop: '0.5rem' }}>
              <button
                type="submit"
                className="btn-primary"
                disabled={submitting || !acceptedTerms}
                style={{ width: '100%', padding: '0.85rem', fontSize: '0.95rem', opacity: acceptedTerms ? 1 : 0.55, transition: 'opacity 0.2s ease' }}
              >
                {submitting ? (
                  <>
                    <Loader2 size={18} className="spin" style={{ animation: 'spin 1s linear infinite' }} />
                    Submitting Application...
                  </>
                ) : (
                  <>Submit Helper Application</>
                )}
              </button>
            </div>

            {/* Server Error Message Bar - Shown under the form as per requirement 5 */}
            {applyError && (
              <div
                id="apply-error-message"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.65rem',
                  background: 'rgba(239, 68, 68, 0.12)',
                  border: '1px solid rgba(239, 68, 68, 0.35)',
                  color: '#f87171',
                  padding: '0.85rem 1.15rem',
                  borderRadius: '8px',
                  fontSize: '0.88rem',
                  lineHeight: 1.45,
                }}
              >
                <AlertCircle size={20} style={{ flexShrink: 0 }} />
                <span>{applyError}</span>
              </div>
            )}
          </form>
        </div>
      ) : (
        /* Confirmation Screen on Successful Application */
        <div className="glass-card" style={{ padding: '2rem', textAlign: 'center' }}>
          <div style={{ display: 'inline-flex', background: 'rgba(16, 185, 129, 0.15)', color: '#34d399', padding: '1rem', borderRadius: '50%', marginBottom: '1rem' }}>
            <CheckCircle size={48} />
          </div>

          <h2 style={{ fontSize: '1.4rem', fontWeight: '800', color: 'var(--text-primary)', marginBottom: '0.5rem' }}>
            Application Submitted Successfully!
          </h2>

          <p style={{ color: 'var(--text-secondary)', fontSize: '0.92rem', marginBottom: '1.5rem', maxWidth: '560px', margin: '0 auto 1.5rem' }}>
            Thank you for applying to support victims on Sahara. Your credentials have been securely stored for administrator review.
          </p>

          {/* Username Prominent Box */}
          <div
            style={{
              background: 'var(--bg-input)',
              border: '1px solid var(--border-glow)',
              borderRadius: '12px',
              padding: '1.25rem',
              maxWidth: '480px',
              margin: '0 auto 1.5rem',
              boxShadow: '0 4px 20px rgba(99, 102, 241, 0.15)',
            }}
          >
            <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: '0.4rem', fontWeight: '600' }}>
              Your Username
            </div>

            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
              <code style={{ fontFamily: 'monospace', fontSize: '1.2rem', fontWeight: '700', color: 'var(--accent-primary)', letterSpacing: '0.05em' }}>
                {submittedApp.username}
              </code>
              <button
                onClick={() => copyToClipboard(submittedApp.username)}
                className="btn-secondary"
                style={{ padding: '0.35rem 0.75rem', fontSize: '0.8rem' }}
                title="Copy username"
              >
                {copied ? <Check size={14} color="#34d399" /> : <Copy size={14} />}
                {copied ? 'Copied!' : 'Copy'}
              </button>
            </div>
          </div>

          {/* Combined reminder note */}
          <div
            style={{
              background: 'rgba(99, 102, 241, 0.1)',
              border: '1px solid rgba(99, 102, 241, 0.3)',
              color: 'var(--text-primary)',
              borderRadius: '10px',
              padding: '0.9rem 1.25rem',
              maxWidth: '560px',
              margin: '0 auto 1.5rem',
              fontSize: '0.88rem',
              lineHeight: 1.5,
              textAlign: 'left',
              display: 'flex',
              alignItems: 'flex-start',
              gap: '0.65rem',
            }}
          >
            <Shield size={20} color="var(--accent-primary)" style={{ flexShrink: 0, marginTop: '2px' }} />
            <div>
              <strong style={{ display: 'block', marginBottom: '0.15rem', color: 'var(--accent-primary)' }}>Remember your username and password.</strong>
              You will need both to log in. Applications are reviewed manually by our team.
            </div>
          </div>

          <button
            onClick={() => setSubmittedApp(null)}
            className="btn-secondary"
            style={{ padding: '0.5rem 1.2rem', fontSize: '0.85rem' }}
          >
            Submit Another Application
          </button>
        </div>
      )}

      {/* Standalone / Below-Confirmation Application Status Box */}
      <div className="glass-card" style={{ padding: '1.75rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', marginBottom: '0.4rem' }}>
          <Search size={22} color="var(--accent-primary)" />
          <h2 style={{ fontSize: '1.15rem', fontWeight: '700', color: 'var(--text-primary)' }}>
            Check My Application Status
          </h2>
        </div>

        <p style={{ color: 'var(--text-secondary)', fontSize: '0.86rem', marginBottom: '1.25rem' }}>
          Already applied? Enter your username and password to check your current verification status.
        </p>

        {/* Status Form */}
        <form onSubmit={handleCheckStatus} style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', marginBottom: '1rem' }}>
          <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
            {/* Username input */}
            <input data-gramm="false" data-gramm_editor="false" data-enable-grammarly="false"
              type="text"
              placeholder="Username"
              value={statusUsername}
              onChange={(e) => setStatusUsername(e.target.value.toLowerCase())}
              autoComplete="username"
              style={{
                flex: 1,
                minWidth: '180px',
                background: 'var(--bg-input)',
                border: '1px solid var(--border-subtle)',
                borderRadius: '8px',
                padding: '0.7rem 0.9rem',
                color: 'var(--text-primary)',
                fontSize: '0.9rem',
                outline: 'none',
              }}
            />
            {/* Password input with eye toggle */}
            <div style={{ position: 'relative', flex: 1, minWidth: '180px' }}>
              <input data-gramm="false" data-gramm_editor="false" data-enable-grammarly="false"
                type={showStatusPassword ? 'text' : 'password'}
                placeholder="Password"
                value={statusPassword}
                onChange={(e) => setStatusPassword(e.target.value)}
                autoComplete="current-password"
                style={{
                  width: '100%',
                  background: 'var(--bg-input)',
                  border: '1px solid var(--border-subtle)',
                  borderRadius: '8px',
                  padding: '0.7rem 2.5rem 0.7rem 0.9rem',
                  color: 'var(--text-primary)',
                  fontSize: '0.9rem',
                  outline: 'none',
                  boxSizing: 'border-box',
                }}
              />
              <button
                type="button"
                onClick={() => setShowStatusPassword((p) => !p)}
                title={showStatusPassword ? 'Hide password' : 'Show password'}
                aria-label={showStatusPassword ? 'Hide password' : 'Show password'}
                style={{
                  position: 'absolute',
                  right: '0.65rem',
                  top: '50%',
                  transform: 'translateY(-50%)',
                  background: 'none',
                  border: 'none',
                  color: 'var(--text-secondary)',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  padding: '0.25rem',
                  borderRadius: '4px',
                }}
              >
                {showStatusPassword ? <EyeOff size={17} /> : <Eye size={17} />}
              </button>
            </div>
            <button
              type="submit"
              className="btn-primary"
              disabled={checkingStatus}
              style={{ padding: '0.7rem 1.4rem', fontSize: '0.88rem', whiteSpace: 'nowrap' }}
            >
              {checkingStatus ? (
                <>
                  <Loader2 size={16} className="spin" style={{ animation: 'spin 1s linear infinite' }} />
                  Checking...
                </>
              ) : (
                <>Check Status</>
              )}
            </button>
          </div>
        </form>

        {/* Status Error Result (e.g. 404 or empty ID) */}
        {statusError && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
              background: 'rgba(239, 68, 68, 0.1)',
              border: '1px solid rgba(239, 68, 68, 0.3)',
              color: '#f87171',
              padding: '0.75rem 1rem',
              borderRadius: '8px',
              fontSize: '0.88rem',
              marginTop: '0.75rem',
            }}
          >
            <AlertCircle size={18} style={{ flexShrink: 0 }} />
            <span>{statusError}</span>
          </div>
        )}

        {/* Status Result Display */}
        {statusResult && (
          <div style={{ marginTop: '1rem' }}>
            {renderStatusBadge(statusResult.status)}
          </div>
        )}
      </div>

    </div>
  );
}
