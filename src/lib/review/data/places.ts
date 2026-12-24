/** Places we recognise in a contact line. Add yours: one word or a short name, separated by commas. */

const list = (text: string) => new Set(text.split(",").map((name) => name.trim().toLowerCase()).filter(Boolean));

export const INDIAN_PLACES = list(`
  India, Bharat, Hyderabad, Secunderabad, Bengaluru, Bangalore, Mysuru, Mysore, Mangaluru, Mangalore, Hubli, Belagavi, Chennai, Madras, Coimbatore, Madurai,
  Tiruchirappalli, Trichy, Salem, Vellore, Tirunelveli, Erode, Mumbai, Navi Mumbai, Thane, Pune, Nagpur, Nashik, Aurangabad, Kolhapur, Solapur, Delhi, New Delhi,
  Gurugram, Gurgaon, Noida, Greater Noida, Ghaziabad, Faridabad, Kolkata, Howrah, Durgapur, Siliguri, Asansol, Ahmedabad, Surat, Vadodara, Rajkot, Gandhinagar,
  Jaipur, Jodhpur, Udaipur, Kota, Ajmer, Lucknow, Kanpur, Varanasi, Agra, Meerut, Prayagraj, Allahabad, Bareilly, Aligarh, Gorakhpur, Bhopal, Indore, Gwalior,
  Jabalpur, Ujjain, Raipur, Bhilai, Bilaspur, Ranchi, Jamshedpur, Dhanbad, Bokaro, Patna, Gaya, Muzaffarpur, Bhagalpur, Bhubaneswar, Cuttack, Rourkela,
  Visakhapatnam, Vizag, Vijayawada, Guntur, Tirupati, Kakinada, Rajahmundry, Nellore, Kurnool, Anantapur, Kadapa, Eluru, Ongole, Warangal, Karimnagar, Nizamabad,
  Khammam, Kochi, Cochin, Ernakulam, Thiruvananthapuram, Trivandrum, Kozhikode, Calicut, Thrissur, Kottayam, Kollam, Kannur, Palakkad, Goa, Panaji, Chandigarh,
  Mohali, Panchkula, Ludhiana, Amritsar, Jalandhar, Patiala, Shimla, Dehradun, Haridwar, Roorkee, Srinagar, Jammu, Guwahati, Shillong, Imphal, Agartala,
  Aizawl, Kohima, Itanagar, Gangtok, Puducherry, Pondicherry, Andhra Pradesh, Arunachal Pradesh, Assam, Bihar, Chhattisgarh, Gujarat, Haryana, Himachal Pradesh,
  Jharkhand, Karnataka, Kerala, Madhya Pradesh, Maharashtra, Manipur, Meghalaya, Mizoram, Nagaland, Odisha, Orissa, Punjab, Rajasthan, Sikkim, Tamil Nadu,
  Telangana, Tripura, Uttar Pradesh, Uttarakhand, West Bengal
`);

export const OTHER_PLACES = list(`
  London, Manchester, Birmingham, Leeds, Glasgow, Edinburgh, Bristol, Dublin, Cork, Paris, Lyon, Berlin, Munich, Hamburg, Frankfurt, Cologne, Stuttgart, Amsterdam,
  Rotterdam, Eindhoven, Brussels, Zurich, Geneva, Vienna, Prague, Warsaw, Krakow, Budapest, Madrid, Barcelona, Lisbon, Porto, Rome, Milan, Stockholm, Copenhagen,
  Oslo, Helsinki, Tallinn, New York, Brooklyn, San Francisco, Los Angeles, San Diego, San Jose, Seattle, Portland, Austin, Dallas, Houston, Chicago, Boston,
  Atlanta, Miami, Denver, Phoenix, Philadelphia, Washington, Toronto, Vancouver, Montreal, Ottawa, Calgary, Sydney, Melbourne, Brisbane, Perth, Auckland, Wellington,
  Singapore, Dubai, Abu Dhabi, Sharjah, Doha, Riyadh, Jeddah, Kuwait City, Muscat, Manama, Kuala Lumpur, Jakarta, Manila, Bangkok, Hanoi, Tokyo, Osaka, Seoul,
  Hong Kong, Shanghai, Beijing, Shenzhen, Taipei, Karachi, Lahore, Islamabad, Dhaka, Chittagong, Kathmandu, Colombo, Nairobi, Lagos, Abuja, Accra, Cairo, Johannesburg,
  Cape Town, Sao Paulo, Mexico City, Buenos Aires, Bogota, Santiago, United Kingdom, UK, England, Scotland, Wales, Ireland, France, Germany, Netherlands, Belgium,
  Switzerland, Austria, Poland, Spain, Portugal, Italy, Sweden, Denmark, Norway, Finland, United States, USA, US, Canada, Australia, New Zealand, UAE,
  United Arab Emirates, Qatar, Saudi Arabia, Kuwait, Oman, Bahrain, Malaysia, Indonesia, Philippines, Thailand, Vietnam, Japan, South Korea, China, Taiwan, Pakistan,
  Bangladesh, Nepal, Sri Lanka, Kenya, Nigeria, Ghana, Egypt, South Africa, Brazil, Mexico, Argentina, Remote
`);
