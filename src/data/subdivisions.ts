export type RegionKey = 'us' | 'mx' | 'ca' | 'in';

export interface Subdivision {
  id: string; // ISO 3166-2, matches TopoJSON feature id
  name: string;
  aliases?: string[];
  capital: string;
  capitalAliases?: string[];
}

export interface RegionMeta {
  key: RegionKey;
  name: string;
  unitLabel: string;
  emoji: string;
  flag: string; // iso2 for flag-icons
  color: string;
  projection: 'albersUsa' | 'mercator';
}

export const REGIONS: Record<RegionKey, RegionMeta> = {
  us: { key: 'us', name: 'United States', unitLabel: 'state', emoji: '🗽', flag: 'us', color: '#3b82f6', projection: 'albersUsa' },
  mx: { key: 'mx', name: 'Mexico', unitLabel: 'state', emoji: '🌮', flag: 'mx', color: '#16a34a', projection: 'mercator' },
  ca: { key: 'ca', name: 'Canada', unitLabel: 'province/territory', emoji: '🍁', flag: 'ca', color: '#dc2626', projection: 'mercator' },
  in: { key: 'in', name: 'India', unitLabel: 'state/territory', emoji: '🐘', flag: 'in', color: '#f97316', projection: 'mercator' },
};

const s = (id: string, name: string, capital: string, capitalAliases?: string[], aliases?: string[]): Subdivision => ({
  id, name, capital, capitalAliases, aliases,
});

export const SUBDIVISIONS: Record<RegionKey, Subdivision[]> = {
  us: [
    s('US-AL', 'Alabama', 'Montgomery'), s('US-AK', 'Alaska', 'Juneau'), s('US-AZ', 'Arizona', 'Phoenix'),
    s('US-AR', 'Arkansas', 'Little Rock'), s('US-CA', 'California', 'Sacramento'), s('US-CO', 'Colorado', 'Denver'),
    s('US-CT', 'Connecticut', 'Hartford'), s('US-DE', 'Delaware', 'Dover'), s('US-FL', 'Florida', 'Tallahassee'),
    s('US-GA', 'Georgia', 'Atlanta'), s('US-HI', 'Hawaii', 'Honolulu'), s('US-ID', 'Idaho', 'Boise'),
    s('US-IL', 'Illinois', 'Springfield'), s('US-IN', 'Indiana', 'Indianapolis'), s('US-IA', 'Iowa', 'Des Moines'),
    s('US-KS', 'Kansas', 'Topeka'), s('US-KY', 'Kentucky', 'Frankfort'), s('US-LA', 'Louisiana', 'Baton Rouge'),
    s('US-ME', 'Maine', 'Augusta'), s('US-MD', 'Maryland', 'Annapolis'), s('US-MA', 'Massachusetts', 'Boston'),
    s('US-MI', 'Michigan', 'Lansing'), s('US-MN', 'Minnesota', 'Saint Paul', ['St. Paul', 'St Paul']),
    s('US-MS', 'Mississippi', 'Jackson'), s('US-MO', 'Missouri', 'Jefferson City'), s('US-MT', 'Montana', 'Helena'),
    s('US-NE', 'Nebraska', 'Lincoln'), s('US-NV', 'Nevada', 'Carson City'), s('US-NH', 'New Hampshire', 'Concord'),
    s('US-NJ', 'New Jersey', 'Trenton'), s('US-NM', 'New Mexico', 'Santa Fe'), s('US-NY', 'New York', 'Albany'),
    s('US-NC', 'North Carolina', 'Raleigh'), s('US-ND', 'North Dakota', 'Bismarck'), s('US-OH', 'Ohio', 'Columbus'),
    s('US-OK', 'Oklahoma', 'Oklahoma City'), s('US-OR', 'Oregon', 'Salem'), s('US-PA', 'Pennsylvania', 'Harrisburg'),
    s('US-RI', 'Rhode Island', 'Providence'), s('US-SC', 'South Carolina', 'Columbia'), s('US-SD', 'South Dakota', 'Pierre'),
    s('US-TN', 'Tennessee', 'Nashville'), s('US-TX', 'Texas', 'Austin'), s('US-UT', 'Utah', 'Salt Lake City'),
    s('US-VT', 'Vermont', 'Montpelier'), s('US-VA', 'Virginia', 'Richmond'), s('US-WA', 'Washington', 'Olympia'),
    s('US-WV', 'West Virginia', 'Charleston'), s('US-WI', 'Wisconsin', 'Madison'), s('US-WY', 'Wyoming', 'Cheyenne'),
  ],
  mx: [
    s('MX-AGU', 'Aguascalientes', 'Aguascalientes'), s('MX-BCN', 'Baja California', 'Mexicali'),
    s('MX-BCS', 'Baja California Sur', 'La Paz'), s('MX-CAM', 'Campeche', 'San Francisco de Campeche', ['Campeche']),
    s('MX-CHP', 'Chiapas', 'Tuxtla Gutiérrez', ['Tuxtla']), s('MX-CHH', 'Chihuahua', 'Chihuahua'),
    s('MX-COA', 'Coahuila', 'Saltillo'), s('MX-COL', 'Colima', 'Colima'),
    s('MX-DIF', 'Mexico City', 'Mexico City', ['Ciudad de México', 'CDMX'], ['Ciudad de México', 'CDMX', 'Distrito Federal']),
    s('MX-DUR', 'Durango', 'Victoria de Durango', ['Durango']), s('MX-GUA', 'Guanajuato', 'Guanajuato'),
    s('MX-GRO', 'Guerrero', 'Chilpancingo', ['Chilpancingo de los Bravo']), s('MX-HID', 'Hidalgo', 'Pachuca', ['Pachuca de Soto']),
    s('MX-JAL', 'Jalisco', 'Guadalajara'), s('MX-MEX', 'State of Mexico', 'Toluca', ['Toluca de Lerdo'], ['México', 'Estado de México']),
    s('MX-MIC', 'Michoacán', 'Morelia'), s('MX-MOR', 'Morelos', 'Cuernavaca'), s('MX-NAY', 'Nayarit', 'Tepic'),
    s('MX-NLE', 'Nuevo León', 'Monterrey'), s('MX-OAX', 'Oaxaca', 'Oaxaca de Juárez', ['Oaxaca']),
    s('MX-PUE', 'Puebla', 'Puebla', ['Puebla de Zaragoza']), s('MX-QUE', 'Querétaro', 'Santiago de Querétaro', ['Querétaro']),
    s('MX-ROO', 'Quintana Roo', 'Chetumal'), s('MX-SLP', 'San Luis Potosí', 'San Luis Potosí'),
    s('MX-SIN', 'Sinaloa', 'Culiacán'), s('MX-SON', 'Sonora', 'Hermosillo'), s('MX-TAB', 'Tabasco', 'Villahermosa'),
    s('MX-TAM', 'Tamaulipas', 'Ciudad Victoria', ['Victoria']), s('MX-TLA', 'Tlaxcala', 'Tlaxcala'),
    s('MX-VER', 'Veracruz', 'Xalapa', ['Jalapa']), s('MX-YUC', 'Yucatán', 'Mérida'), s('MX-ZAC', 'Zacatecas', 'Zacatecas'),
  ],
  ca: [
    s('CA-BC', 'British Columbia', 'Victoria'), s('CA-AB', 'Alberta', 'Edmonton'), s('CA-SK', 'Saskatchewan', 'Regina'),
    s('CA-MB', 'Manitoba', 'Winnipeg'), s('CA-ON', 'Ontario', 'Toronto'), s('CA-QC', 'Quebec', 'Quebec City', ['Québec', 'Quebec'], ['Québec']),
    s('CA-NB', 'New Brunswick', 'Fredericton'), s('CA-NS', 'Nova Scotia', 'Halifax'),
    s('CA-PE', 'Prince Edward Island', 'Charlottetown', undefined, ['PEI']), s('CA-NL', 'Newfoundland and Labrador', "St. John's", ['St Johns', 'Saint Johns'], ['Newfoundland']),
    s('CA-YT', 'Yukon', 'Whitehorse'), s('CA-NT', 'Northwest Territories', 'Yellowknife'), s('CA-NU', 'Nunavut', 'Iqaluit'),
  ],
  in: [
    s('IN-AP', 'Andhra Pradesh', 'Amaravati'), s('IN-AR', 'Arunachal Pradesh', 'Itanagar'), s('IN-AS', 'Assam', 'Dispur'),
    s('IN-BR', 'Bihar', 'Patna'), s('IN-CT', 'Chhattisgarh', 'Raipur'), s('IN-GA', 'Goa', 'Panaji', ['Panjim']),
    s('IN-GJ', 'Gujarat', 'Gandhinagar'), s('IN-HR', 'Haryana', 'Chandigarh'), s('IN-HP', 'Himachal Pradesh', 'Shimla'),
    s('IN-JH', 'Jharkhand', 'Ranchi'), s('IN-KA', 'Karnataka', 'Bengaluru', ['Bangalore']),
    s('IN-KL', 'Kerala', 'Thiruvananthapuram', ['Trivandrum']), s('IN-MP', 'Madhya Pradesh', 'Bhopal'),
    s('IN-MH', 'Maharashtra', 'Mumbai', ['Bombay']), s('IN-MN', 'Manipur', 'Imphal'), s('IN-ML', 'Meghalaya', 'Shillong'),
    s('IN-MZ', 'Mizoram', 'Aizawl'), s('IN-NL', 'Nagaland', 'Kohima'), s('IN-OR', 'Odisha', 'Bhubaneswar', undefined, ['Orissa']),
    s('IN-PB', 'Punjab', 'Chandigarh'), s('IN-RJ', 'Rajasthan', 'Jaipur'), s('IN-SK', 'Sikkim', 'Gangtok'),
    s('IN-TN', 'Tamil Nadu', 'Chennai', ['Madras']), s('IN-TG', 'Telangana', 'Hyderabad'), s('IN-TR', 'Tripura', 'Agartala'),
    s('IN-UP', 'Uttar Pradesh', 'Lucknow'), s('IN-UT', 'Uttarakhand', 'Dehradun', ['Dehra Dun']), s('IN-WB', 'West Bengal', 'Kolkata', ['Calcutta']),
    s('IN-AN', 'Andaman and Nicobar Islands', 'Port Blair', ['Sri Vijaya Puram'], ['Andaman and Nicobar']),
    s('IN-CH', 'Chandigarh', 'Chandigarh'), s('IN-DH', 'Dadra and Nagar Haveli and Daman and Diu', 'Daman'),
    s('IN-DL', 'Delhi', 'New Delhi', ['Delhi']), s('IN-JK', 'Jammu and Kashmir', 'Srinagar', ['Jammu']),
    s('IN-LA', 'Ladakh', 'Leh'), s('IN-LD', 'Lakshadweep', 'Kavaratti'), s('IN-PY', 'Puducherry', 'Puducherry', ['Pondicherry'], ['Pondicherry']),
  ],
};
