// Biển báo: số hiệu, tên, mô tả. Nguồn: thi.laixeanninh.vn theo yêu cầu của người dùng; người dùng đã xác nhận nội dung 16/12/2026.
export type BienBao = { code: string; name: string; desc: string; img: string };
export const NHOM_BIEN_BAO: { title: string; signs: BienBao[] }[] = [
 {
  "title": "Biển cấm",
  "signs": [
   {
    "code": "P.101",
    "name": "Đường cấm",
    "desc": "Biển báo đường cấm tất cả các loại phương tiện tham gia giao thông đi lại cả hai hướng, trừ xe ưu tiên theo luật định.",
    "img": "P101.png"
   },
   {
    "code": "P.102",
    "name": "Cấm đi ngược chiều",
    "desc": "Biển báo đường cấm tất cả các loại phương tiện tham gia giao thông đi vào theo chiều đặt biển.",
    "img": "P102.png"
   },
   {
    "code": "P.103a",
    "name": "Cấm ô tô",
    "desc": "Biển báo đường cấm tất cả các loại xe cơ giới kể cả mô tô 3 bánh có thùng đi qua, trừ xe mô tô 2 bánh, xe gắn máy (kể cả xe máy điện) và các xe được ưu tiên theo Luật Giao thông đường bộ.",
    "img": "P103a.png"
   },
   {
    "code": "P.103b",
    "name": "Cấm ô tô rẽ phải",
    "desc": "Biển báo đường cấm xe ô tô rẽ phải ( kể cả xe mô tô ba bánh), trừ các xe được ưu tiên theo Luật Giao thông đường bộ.",
    "img": "P103b.png"
   },
   {
    "code": "P.103c",
    "name": "Cấm ô tô rẽ trái",
    "desc": "Biển báo đường cấm xe ô tô rẽ trái và cũng không được phép quay đầu xe, trừ các xe được ưu tiên theo Luật Giao thông đường bộ.",
    "img": "P103c.png"
   },
   {
    "code": "P.104",
    "name": "Cấm mô tô",
    "desc": "Biển báo đường cấm tất cả các loại mô tô đi qua, trừ các loại xe mô tô được ưu tiên theo Luật Giao thông đường bộ.",
    "img": "P104.png"
   },
   {
    "code": "P.105",
    "name": "Cấm ô tô và mô tô",
    "desc": "Biển báo đường cấm tất cả xe cơ giới và xe mô tô đi qua trừ xe gắn máy và xe được ưu tiên theo Luật Giao thông đường bộ.",
    "img": "P105.png"
   },
   {
    "code": "P.106a",
    "name": "Cấm ô tô tải",
    "desc": "Biển báo đường cấm tất cả các loại xe ô tô tải trừ các xe được ưu tiên theo Luật Giao thông đường bộ, hiệu lực cấm đối với cả máy kéo và xe máy chuyên dùng.",
    "img": "P106a.png"
   },
   {
    "code": "P.106b",
    "name": "Cấm ô tô tải theo trọng lượng",
    "desc": "Trọng lượng được tính theo tấn ghi trên biển",
    "img": "P106b.png"
   },
   {
    "code": "P.106c",
    "name": "Cấm ô tô tải chở hàng nguy hiểm",
    "desc": "Biển báo P.106c đường cấm tất cả các loại xe ô tô tải chở hàng nguy hiểm.",
    "img": "P106c.png"
   },
   {
    "code": "P.107",
    "name": "Cấm ô tô khách và ô tô tải",
    "desc": "Biển báo đường cấm xe ô tô khách và các loại xe ô tô tải, kể cả máy kéo và xe máy chuyên dùng đi qua, trừ các xe được ưu tiên theo Luật Giao thông đường bộ.",
    "img": "P107.png"
   },
   {
    "code": "P.107a",
    "name": "Cấm ô tô khách",
    "desc": "Biển báo đường cấm ôtô chở khách đi qua trừ các xe ưu tiên theo quy định. Biển này không cấm xe buýt.",
    "img": "P107a.png"
   },
   {
    "code": "P.107b",
    "name": "Cấm xe taxi",
    "desc": "Biển báo đường cấm ôtô taxi đi lại. Trường hợp cấm xe ôtô taxi theo giờ thì đặt biển phụ ghi giờ cấm.",
    "img": "P107b.png"
   },
   {
    "code": "P.108",
    "name": "Cấm ôtô kéo rơ moóc",
    "desc": "Biển báo đường cấm tất cả các loại xe cơ giới kéo theo rơ moóc kể cả xe mô tô, máy kéo, xe ô tô khách kéo theo rơ moóc đi qua, trừ loại xe ô tô sơ mi rơ moóc và các xe được ưu tiên theo Luật Giao thông đường bộ (có kéo theo rơ moóc).",
    "img": "P108.png"
   },
   {
    "code": "P.108a",
    "name": "Cấm xe sơ-mi rơ-moóc",
    "desc": "Biển báo đường cấm các loại xe sơ-mi-rơ-moóc và các xe kéo rơ- moóc trừ các xe được ưu tiên (có dạng xe sơ-mi-rơ-moóc hoặc có kéo theo rơ-moóc) theo quy định.",
    "img": "P108a.png"
   },
   {
    "code": "P.109",
    "name": "Cấm máy kéo",
    "desc": "Biển báo đường cấm tất cả các loại máy kéo, kể cả máy kéo bánh hơi và bánh xích đi qua.",
    "img": "P109.png"
   },
   {
    "code": "P.110a",
    "name": "Cấm xe đạp",
    "desc": "Biển báo đường cấm xe đạp đi qua. Biển không có giá trị cấm những người dắt xe đạp.",
    "img": "P110a.png"
   },
   {
    "code": "P.110b",
    "name": "Cấm xe đạp thồ",
    "desc": "Biển báo đường cấm xe đạp thồ đi qua. Biển không có giá trị cấm người dắt loại xe này.",
    "img": "P110b.png"
   },
   {
    "code": "P.111a",
    "name": "Cấm xe gắn máy",
    "desc": "Biển báo đường cấm xe gắn máy đi qua. Biển không có giá trị cấm đối với xe đạp.",
    "img": "P111a.png"
   },
   {
    "code": "P.112",
    "name": "Cấm người đi bộ",
    "desc": "Biển báo đường cấm người đi bộ qua lại.",
    "img": "P112.png"
   },
   {
    "code": "P.113",
    "name": "Cấm xe người kéo, đẩy",
    "desc": "Biển báo đường cấm xe người kéo đẩy đi qua. Biển không có giá trị cấm những xe nôi của trẻ em và phương tiện chuyên dùng để đi lại của những người khuyết tật.",
    "img": "P113.png"
   },
   {
    "code": "P.114",
    "name": "Cấm xe súc vật kéo",
    "desc": "Biển báo đường cấm súc vật vận tải hàng hóa hoặc hành khách dù kéo xe hay chở trên lưng đi qua.",
    "img": "P114.png"
   },
   {
    "code": "P.115",
    "name": "Hạn chế trọng lượng xe",
    "desc": "Biển báo đường cấm các loại phương tiện giao thông đường bộ kể cả các xe được ưu tiên theo Luật Giao thông đường bộ có trọng lượng toàn bộ (cả xe và hàng) vượt quá trị số ghi trên biển tính bằng tấn đi qua.",
    "img": "P115.png"
   },
   {
    "code": "P.116",
    "name": "Hạn chế trọng lượng trên trục xe",
    "desc": "Biển báo đường cấm các loại phương tiện giao thông đường bộ, kể cả các xe được ưu tiên theo Luật Giao thông đường bộ có trọng lượng toàn bộ (cả xe và hàng) phân bố trên một trục bất kỳ của xe vượt quá trị số ghi trên biển tính bằng tấn đi qua.",
    "img": "P116.png"
   },
   {
    "code": "P.117",
    "name": "Hạn chế chiều cao",
    "desc": "Biển có hiệu lực cấm các loại phương tiện giao thông đường bộ đi qua, kể cả các xe được ưu tiên theo Luật Giao thông đường bộ có chiều cao (tính đến điểm cao nhất cả xe và hàng hóa) vượt quá trị số ghi trên biển tính bằng mét đi qua.",
    "img": "P117.png"
   },
   {
    "code": "P.118",
    "name": "Hạn chế chiều ngang",
    "desc": "Biển có hiệu lực cấm các loại phương tiện giao thông đường bộ kể cả các xe được ưu tiên theo Luật Giao thông đường bộ có chiều ngang (cả xe và hàng hóa) vượt quá trị số ghi trên biển tính bằng mét đi qua.",
    "img": "P118.png"
   },
   {
    "code": "P.119",
    "name": "Hạn chế chiều dài ô tô",
    "desc": "Biển báo đường cấm các loại xe (cơ giới và thô sơ), kể cả các xe được ưu tiên theo Luật Giao thông đường bộ, có độ dài toàn bộ (cả xe và hàng) vượt quá trị số ghi trên biển tính bằng mét đi qua.",
    "img": "P119.png"
   },
   {
    "code": "P.120",
    "name": "Hạn chế chiều dài ô tô kéo moóc",
    "desc": "Biển báo đường cấm các loại phương tiện giao thông đường bộ kéo theo rơ moóc kể cả ô tô sơ mi rơ moóc và các xe được ưu tiên theo Luật Giao thông đường bộ kéo theo rơ moóc có độ dài toàn bộ (cả xe, rơ moóc và hàng) vượt quá trị số ghi trên biển đi qua.",
    "img": "P120.png"
   },
   {
    "code": "P.121",
    "name": "Cự ly tối thiểu giữa hai xe",
    "desc": "Biển báo xe ô tô phải đi cách nhau một khoảng tối thiểu. Biển có hiệu lực cấm các xe ô tô không được đi cách nhau với cự ly nhỏ hơn trị số ghi trên biển tính bằng mét, kể cả các xe được ưu tiên theo Luật Giao thông đường bộ.",
    "img": "P121.png"
   },
   {
    "code": "P.123a",
    "name": "Cấm rẽ trái",
    "desc": "Biển báo đường cấm các loại phương tiện giao thông đường bộ (xe cơ giới và xe thô sơ) rẽ trái, trừ các xe được ưu tiên theo Luật Giao thông đường bộ. Biển không có giá trị cấm quay đầu xe.",
    "img": "P123a.png"
   },
   {
    "code": "P.123b",
    "name": "Cấm rẽ phải",
    "desc": "Biển báo đường cấm các loại phương tiện giao thông đường bộ (xe cơ giới và xe thô sơ) rẽ phải, trừ các xe được ưu tiên theo Luật Giao thông đường bộ. Biển không có giá trị cấm quay đầu xe.",
    "img": "P123b.png"
   },
   {
    "code": "P.124a",
    "name": "Cấm quay đầu xe",
    "desc": "Biển báo đường cấm các loại phương tiện giao thông đường bộ quay đầu xe theo kiểu chữ U, trừ các xe được ưu tiên theo Luật Giao thông đường bộ. Biển không có giá trị cấm rẽ trái để sang hướng đường khác.",
    "img": "P124a.png"
   },
   {
    "code": "P.124b",
    "name": "Cấm ô tô quay đầu",
    "desc": "Biển báo đường cấm xe ô tô và xe mô tô 3 bánh quay đầu xe theo kiểu chữ U, trừ các xe được ưu tiên theo Luật Giao thông đường bộ.",
    "img": "P124b.png"
   },
   {
    "code": "P.124c",
    "name": "Cấm rẽ trái và quay đầu xe",
    "desc": "Biển báo cấm các loại xe rẽ trái đồng thời cấm quay đầu, trừ các xe được ưu tiên theo Luật Giao thông đường bộ.",
    "img": "P124c.png"
   },
   {
    "code": "P.124d",
    "name": "Cấm rẽ phải và quay đầu xe",
    "desc": "Biển báo cấm các loại xe rẽ phải đồng thời cấm quay đầu, trừ các xe được ưu tiên theo Luật Giao thông đường bộ.",
    "img": "P124d.png"
   },
   {
    "code": "P.124e",
    "name": "Cấm ô tô rẽ trái và quay xe",
    "desc": "Biển báo cấm xe ôtô rẽ trái và đồng thời cấm quay đầu phải, trừ các xe được ưu tiên theo Luật Giao thông đường bộ.",
    "img": "P124e.png"
   },
   {
    "code": "P.124f",
    "name": "Cấm ô tô rẽ phải và quay xe",
    "desc": "Biển báo cấm xe ôtô rẽ phải và đồng thời cấm quay đầu phải, trừ các xe được ưu tiên theo Luật Giao thông đường bộ.",
    "img": "P124f.png"
   },
   {
    "code": "P.125",
    "name": "Cấm vượt",
    "desc": "Biển có hiệu lực cấm tất cả các loại xe cơ giới vượt nhau, kể cả các xe được ưu tiên theo Luật Giao thông đường bộ. được phép vượt xe mô tô 2 bánh, xe gắn máy. Biển hết hiệu lực cấm khi có biển số DP.133 'Hết cấm vượt' hoặc đến chỗ có biển số DP.135 'Hết tất cả các lệnh cấm' nếu đồng thời có nhiều biển cấm khác hết tác dụng.",
    "img": "P125.png"
   },
   {
    "code": "P.126",
    "name": "Cấm ôtô tải vượt",
    "desc": "Biển có hiệu lực cấm các loại ôtô tải có khối lượng chuyên chở (theo Giấy chứng nhận kiểm định an toàn kỹ thuật và bảo vệ môi trường phương tiện giao thông cơ giới đường bộ) lớn hơn 3.500 kg (3,5 tấn) kể cả các xe được ưu tiên theo quy định vượt xe cơ giới khác. được phép vượt xe máy 2 bánh, xe gắn máy. Biển không có giá trị cấm các loại xe cơ giới khác vượt nhau và vượt xe ô tô tải.",
    "img": "P126.png"
   },
   {
    "code": "P.127",
    "name": "Tốc độ tối đa cho phép",
    "desc": "Biển có hiệu lực cấm tất cả các loại xe cơ giới đường bộ chạy với tốc độ tối đa vượt quá trị số ghi trên biển (tính bằng km/h), trừ các xe được ưu tiên theo Luật Giao thông đường bộ.",
    "img": "P127.png"
   },
   {
    "code": "P.127a",
    "name": "Tốc độ tối đa cho phép về ban đêm",
    "desc": "Biển có hiệu lực cấm tất cả các loại xe cơ giới đường bộ chạy ban đêm với tốc độ tối đa vượt quá trị số ghi trên biển (tính bằng km/h), trừ một số trường hợp ưu tiên được quy định.",
    "img": "P127a.png"
   },
   {
    "code": "P.127b",
    "name": "Tốc độ tối đa trên từng làn đường",
    "desc": "Biển ghép tốc độ tối đa cho phép trên từng làn đường",
    "img": "P127b.png"
   },
   {
    "code": "P.127c",
    "name": "Tốc độ tối đa phương tiện trên từng làn đường",
    "desc": "Biển ghép tốc độ tối đa cho phép theo phương tiện, trên từng làn đường",
    "img": "P127c.png"
   },
   {
    "code": "P.127d",
    "name": "Biển hết hạn chế tốc độ tối đa",
    "desc": "Biển hết hạn chế tốc độ tối đa cho phép theo biển ghép",
    "img": "P127d.png"
   },
   {
    "code": "P.128",
    "name": "Cấm bóp còi",
    "desc": "Biển báo cấm các loại xe cơ giới sử dụng còi.",
    "img": "P128.png"
   },
   {
    "code": "P.129",
    "name": "Kiểm tra",
    "desc": "Biển báo nơi đặt trạm kiểm tra, các loại phương tiện vận tải qua đó phải dừng lại để làm thủ tục kiểm tra, kiểm soát theo quy định.",
    "img": "P129.png"
   },
   {
    "code": "P.130",
    "name": "Cấm dừng và đỗ xe",
    "desc": "Biển có hiệu lực cấm các loại xe cơ giới đường bộ dừng và đỗ lại ở phía đường có đặt biển,",
    "img": "P130.png"
   },
   {
    "code": "P.131a",
    "name": "Cấm đỗ xe",
    "desc": "Biển số 131a có hiệu lực cấm các loại xe cơ giới đỗ ở phía đường có đặt biển vào bất kể ngày nào.",
    "img": "P131a.png"
   },
   {
    "code": "P.131b",
    "name": "Cấm đỗ xe ngày lẻ",
    "desc": "Biển có hiệu lực cấm các loại xe cơ giới đỗ ở phía đường có đặt biển vào những ngày lẻ.",
    "img": "P131b.png"
   },
   {
    "code": "P.131c",
    "name": "Cấm đỗ xe ngày chẵn",
    "desc": "Biển có hiệu lực cấm các loại xe cơ giới đỗ ở phía đường có đặt biển vào những ngày chẵn.",
    "img": "P131c.png"
   },
   {
    "code": "P.132",
    "name": "Nhường cho xe ngược chiều qua đường hẹp",
    "desc": "Biển báo cho các loại phương tiện giao thông đường bộ (cơ giới và thô sơ), kể cả các xe được ưu tiên theo Luật Giao thông đường bộ đi theo chiều nhìn thấy biển phải nhường đường cho các loại xe cơ giới đi theo chiều ngược lại khi đi qua các đoạn đường và cầu hẹp.",
    "img": "P132.png"
   },
   {
    "code": "DP.133",
    "name": "Hết cấm vượt",
    "desc": "Biển báo cho người lái xe biết hiệu lực của biển số P.125 'Cấm vượt' và biển số P.126 'Cấm ô tô tải vượt' hết tác dụng.",
    "img": "DP133.png"
   },
   {
    "code": "DP.134",
    "name": "Hết hạn chế tốc độ tối đa",
    "desc": "Biển báo cho người lái xe biết hiệu lực của biển số P.127 'Hạn chế tốc độ tối đa' hết tác dụng. Kể từ biển này, các xe được phép chạy với tốc độ tối đa đã quy định trong Luật Giao thông đường bộ.",
    "img": "DP134.png"
   },
   {
    "code": "DP.135",
    "name": "Hết tất cả các lệnh cấm",
    "desc": "Biển báo cho người lái xe biết hiệu lực của biển số P.121 'Cự ly tối thiểu giữa hai xe' và các biển từ biển số P.125 đến P.131 (a, b, c) được đặt trước đó cùng hết tác dụng.",
    "img": "DP135.png"
   },
   {
    "code": "P.136",
    "name": "Cấm đi thẳng",
    "desc": "Biển được đặt trước nơi đường giao nhau và có hiệu lực cấm tất cả các loại phương tiện giao thông đường bộ (cơ giới và thô sơ) đi thẳng ở nơi đường giao nhau.",
    "img": "P136.png"
   },
   {
    "code": "P.137",
    "name": "Cấm rẽ trái và rẽ phải",
    "desc": "Biển được đặt trước nơi đường giao nhau và có hiệu lực cấm tất cả các loại phương tiện giao thông đường bộ (cơ giới và thô sơ) rẽ trái và rẽ phải ở nơi đường giao nhau.",
    "img": "P137.png"
   },
   {
    "code": "P.138",
    "name": "Cấm đi thẳng và rẽ trái",
    "desc": "Biển được đặt trước nơi đường giao nhau và có hiệu lực cấm tất cả các loại phương tiện giao thông đường bộ (cơ giới và thô sơ) đi thẳng và rẽ trái ở nơi đường giao nhau.",
    "img": "P138.png"
   },
   {
    "code": "P.139",
    "name": "Cấm đi thẳng và rẽ phải",
    "desc": "Biển được đặt trước nơi đường giao nhau và có hiệu lực cấm tất cả các loại phương tiện giao thông đường bộ (cơ giới và thô sơ) đi thẳng và rẽ phải ở nơi đường giao nhau.",
    "img": "P139.png"
   },
   {
    "code": "P.140",
    "name": "Cấm xe công nông và các loại xe tương tự",
    "desc": "Biển báo đường cấm tất cả các loại xe công nông và các loại xe tương tự đi qua.",
    "img": "P140.png"
   },
   {
    "code": "S.508a",
    "name": "Biển cấm theo giờ",
    "desc": "Khi cần báo hiệu cấm các loại phương tiện giao thông đường bộ theo giờ trong thành phố, thị xã phải đặt biển phụ số S508(a,b) dưới biển cấm và có chú thích bằng tiếng Việt, phụ đề tiếng Anh trong biển này.",
    "img": "S508a.png"
   },
   {
    "code": "S.508b",
    "name": "Biển cấm theo giờ",
    "desc": "Khi cần báo hiệu cấm các loại phương tiện giao thông đường bộ theo giờ trong thành phố, thị xã phải đặt biển phụ số S508(a,b) dưới biển cấm và có chú thích bằng tiếng Việt, phụ đề tiếng Anh trong biển này.",
    "img": "S508b.png"
   }
  ]
 },
 {
  "title": "Biển nguy hiểm",
  "signs": [
   {
    "code": "W.201a",
    "name": "Chỗ ngoặt nguy hiểm bên trái",
    "desc": "Biển báo đường sắp đến chỗ ngoặt nguy hiểm.",
    "img": "W201a.png"
   },
   {
    "code": "W.201b",
    "name": "Chỗ ngoặt nguy hiểm bên phải",
    "desc": "Biển báo đường sắp đến chỗ ngoặt nguy hiểm.",
    "img": "W201b.png"
   },
   {
    "code": "W.201c",
    "name": "Chỗ ngoặt nguy hiểm có nguy cơ lật bên phải",
    "desc": "Biển số W.201c chỗ ngoặt nguy hiểm có nguy cơ lật xe bên phải khi đường cong vòng sang trái.",
    "img": "W201c.png"
   },
   {
    "code": "W.201d",
    "name": "Chỗ ngoặt nguy hiểm có nguy cơ lật bên trái",
    "desc": "Biển số W.201d chỗ ngoặt nguy hiểm có nguy cơ lật xe bên trái khi đường cong vòng bên phải.",
    "img": "W201d.png"
   },
   {
    "code": "W.202a",
    "name": "Nhiều chỗ ngoặt nguy hiểm liên tiếp",
    "desc": "Biển báo sắp đến đoạn đường ngoặt liên tiếp (có từ 3 đoạn cong ngược chiều nhau) rất nguy hiểm, người lái xe cần giảm tốc độ.",
    "img": "W202a.png"
   },
   {
    "code": "W.202b",
    "name": "Nhiều chỗ ngoặt nguy hiểm liên tiếp",
    "desc": "Biển báo sắp đến đoạn đường ngoặt liên tiếp (có từ 3 đoạn cong ngược chiều nhau) rất nguy hiểm, người lái xe cần giảm tốc độ.",
    "img": "W202b.png"
   },
   {
    "code": "W.203a",
    "name": "Đường bị hẹp cả hai bên",
    "desc": "Biển báo sắp đến chỗ một đoạn đường bị hẹp đột ngột.",
    "img": "W203a.png"
   },
   {
    "code": "W.203b",
    "name": "Đường bị hẹp bên trái",
    "desc": "Biển báo sắp đến chỗ một đoạn đường bị hẹp đột ngột.",
    "img": "W203b.png"
   },
   {
    "code": "W.203c",
    "name": "Đường bị hẹp bên phải",
    "desc": "Biển báo sắp đến chỗ một đoạn đường bị hẹp đột ngột.",
    "img": "W203c.png"
   },
   {
    "code": "W.204",
    "name": "Đường hai chiều",
    "desc": "Biển báo hiệu sắp đến đoạn đường chỉ có một làn đường mà tạm thời (đường do sửa chữa hoặc có trở ngại ở một phía đường mà phải tổ chức đi lại cho phương tiện cả hai chiều trên phía đường còn lại) hay thường xuyên các chiều xe đi và về vẫn phải dùng chung. Khi qua đoạn đường này, lái xe cần thận trọng với xe phía chiều ngược lại.",
    "img": "W204.png"
   },
   {
    "code": "W.205a",
    "name": "Nơi giao nhau của đường đồng cấp",
    "desc": "Biển báo hiệu sắp đến nơi giao nhau của các tuyến đường cùng cấp (không có đường nào ưu tiên) trên cùng một mặt bằng.",
    "img": "W205a.png"
   },
   {
    "code": "W.205b",
    "name": "Nơi giao nhau của đường đồng cấp",
    "desc": "Biển báo hiệu sắp đến nơi giao nhau của các tuyến đường cùng cấp (không có đường nào ưu tiên) trên cùng một mặt bằng.",
    "img": "W205b.png"
   },
   {
    "code": "W.205c",
    "name": "Nơi giao nhau của đường đồng cấp",
    "desc": "Biển báo hiệu sắp đến nơi giao nhau của các tuyến đường cùng cấp (không có đường nào ưu tiên) trên cùng một mặt bằng.",
    "img": "W205c.png"
   },
   {
    "code": "W.205d",
    "name": "Nơi giao nhau của đường đồng cấp",
    "desc": "Biển báo hiệu sắp đến nơi giao nhau của các tuyến đường cùng cấp (không có đường nào ưu tiên) trên cùng một mặt bằng.",
    "img": "W205d.png"
   },
   {
    "code": "W.205e",
    "name": "Nơi giao nhau của đường đồng cấp",
    "desc": "Biển báo hiệu sắp đến nơi giao nhau của các tuyến đường cùng cấp (không có đường nào ưu tiên) trên cùng một mặt bằng.",
    "img": "W205e.png"
   },
   {
    "code": "W.206",
    "name": "Giao nhau chạy theo vòng xuyến",
    "desc": "Biển báo hiệu nơi giao nhau có bố trí đảo an toàn ở giữa điểm giao, các loại xe qua điểm giao vòng trái phải đi vòng xuyến qua đảo an toàn.",
    "img": "W206.png"
   },
   {
    "code": "W.207a",
    "name": "Giao nhau với đường không ưu tiên",
    "desc": "Biển báo hiệu đường ưu tiên sắp đến nơi giao nhau với đường không ưu tiên.",
    "img": "W207a.png"
   },
   {
    "code": "W.207b",
    "name": "Giao nhau với đường không ưu tiên",
    "desc": "Biển báo hiệu đường ưu tiên sắp đến nơi giao nhau với đường không ưu tiên.",
    "img": "W207b.png"
   },
   {
    "code": "W.207c",
    "name": "Giao nhau với đường không ưu tiên",
    "desc": "Biển báo hiệu đường ưu tiên sắp đến nơi giao nhau với đường không ưu tiên.",
    "img": "W207c.png"
   },
   {
    "code": "W.207d",
    "name": "Giao nhau với đường không ưu tiên",
    "desc": "Biển báo hiệu đường ưu tiên sắp đến nơi giao nhau với đường không ưu tiên.",
    "img": "W207d.png"
   },
   {
    "code": "W.207e",
    "name": "Giao nhau với đường không ưu tiên",
    "desc": "Biển báo hiệu đường ưu tiên sắp đến nơi giao nhau với đường không ưu tiên.",
    "img": "W207e.png"
   },
   {
    "code": "W.207f",
    "name": "Giao nhau với đường không ưu tiên",
    "desc": "Biển báo hiệu đường ưu tiên sắp đến nơi giao nhau với đường không ưu tiên.",
    "img": "W207f.png"
   },
   {
    "code": "W.207g",
    "name": "Giao nhau với đường không ưu tiên",
    "desc": "Biển báo hiệu đường ưu tiên sắp đến nơi giao nhau với đường không ưu tiên.",
    "img": "W207g.png"
   },
   {
    "code": "W.207h",
    "name": "Giao nhau với đường không ưu tiên",
    "desc": "Biển báo hiệu đường ưu tiên sắp đến nơi giao nhau với đường không ưu tiên.",
    "img": "W207h.png"
   },
   {
    "code": "W.207i",
    "name": "Giao nhau với đường không ưu tiên",
    "desc": "Biển báo hiệu đường ưu tiên sắp đến nơi giao nhau với đường không ưu tiên.",
    "img": "W207i.png"
   },
   {
    "code": "W.207k",
    "name": "Giao nhau với đường không ưu tiên",
    "desc": "Biển báo hiệu đường ưu tiên sắp đến nơi giao nhau với đường không ưu tiên.",
    "img": "W207k.png"
   },
   {
    "code": "W.207l",
    "name": "Giao nhau với đường không ưu tiên",
    "desc": "Biển báo hiệu đường ưu tiên sắp đến nơi giao nhau với đường không ưu tiên.",
    "img": "W207l.png"
   },
   {
    "code": "W.208",
    "name": "Giao nhau với đường ưu tiên",
    "desc": "Biển báo hiệu đường không đươc ưu tiên sắp đến nơi giao nhau với đường ưu tiên (biển được đặt trên đường không ưu tiên). Các xe đi trên đường có đặt biển này phải nhường đường cho xe đi trên đường ưu tiên khi qua nơi giao nhau, trừ các loại xe được ưu tiên theo Luật Giao thông đường bộ.",
    "img": "W208.png"
   },
   {
    "code": "W.209",
    "name": "Giao nhau có tín hiệu đèn",
    "desc": "Biển báo hiệu nơi giao nhau có sự điều khiển giao thông bằng tín hiệu đèn.",
    "img": "W209.png"
   },
   {
    "code": "W.210",
    "name": "Giao nhau với đường sắt có rào chắn",
    "desc": "Biển báo hiệu sắp đến chỗ giao nhau giữa đường bộ và đường sắt có rào chắn kín hay nửa kín ở cả hai bên đường sắt và có nhân viên ngành đường sắt điều khiển giao thông.",
    "img": "W210.png"
   },
   {
    "code": "W.211a",
    "name": "Giao nhau với đường sắt không có rào chắn",
    "desc": "Biển báo hiệu sắp đến chỗ giao nhau giữa đường bộ và đường sắt hoặc đường bộ và đường sắt có từng đoạn đi chung với nhau không có rào chắn, không có người điều khiển giao thông.",
    "img": "W211a.png"
   },
   {
    "code": "W.211b",
    "name": "Giao nhau với đường tàu điện",
    "desc": "Biển báo hiệu sắp đến chỗ giao nhau cùng mức giữa đường bộ với đường tàu điện.",
    "img": "W211b.png"
   },
   {
    "code": "W.212",
    "name": "Cầu hẹp",
    "desc": "Biển báo hiệu sắp đến cầu hẹp (loại cầu có chiều rộng lòng cầu nhỏ hơn hoặc bằng 4,5 m). Khi qua cầu này, lái xe phải đi chậm, quan sát, nhường nhau và dừng lại chờ ở hai đầu cầu.",
    "img": "W212.png"
   },
   {
    "code": "W.213",
    "name": "Cầu tạm",
    "desc": "Biển báo hiệu sắp đến cầu tạm (loại cầu được làm để sử dụng tạm thời cho xe qua lại). Khi gặp biển này lái xe cần thận trọng và lưu ý sau mỗi trận mưa lũ hoặc khi nước ngập nhất thiết không qua cầu.",
    "img": "W213.png"
   },
   {
    "code": "W.214",
    "name": "Cầu xoay-cầu cất",
    "desc": "Biển báo hiệu sắp đến cầu xoay, cầu cất (loại cầu trong từng thời gian có cắt giao thông đường bộ để cho tàu thuyền qua lại). Các phương tiện đi trên đường bộ phải chờ đợi.",
    "img": "W214.png"
   },
   {
    "code": "W.215a",
    "name": "Kè vực sâu phía trước",
    "desc": "Biển báo hiệu sắp đến những chỗ có kè, vực sâu hoặc bờ sông áp sát đường, lái xe cần đề phòng tình huống nguy hiểm vượt kè, tụt xuống vực sâu (thường xảy ra ở những chỗ nguy hiểm).",
    "img": "W215a.png"
   },
   {
    "code": "W.215b",
    "name": "Kè vực sâu phía trước",
    "desc": "Biển báo hiệu sắp đến những chỗ có kè, vực sâu hoặc bờ sông áp sát đường, lái xe cần đề phòng tình huống nguy hiểm vượt kè, tụt xuống vực sâu (thường xảy ra ở những chỗ nguy hiểm).",
    "img": "W215b.png"
   },
   {
    "code": "W.215c",
    "name": "Kè vực sâu phía trước",
    "desc": "Biển báo hiệu sắp đến những chỗ có kè, vực sâu hoặc bờ sông áp sát đường, lái xe cần đề phòng tình huống nguy hiểm vượt kè, tụt xuống vực sâu (thường xảy ra ở những chỗ nguy hiểm).",
    "img": "W215c.png"
   },
   {
    "code": "W.216a",
    "name": "Đường ngầm",
    "desc": "Biển báo hiệu sắp đến chỗ có đường ngầm (đường tràn), đoạn đường vượt qua sông, suối, khe cạn mà nước có thể tràn qua thường xuyên hoặc khi có lũ.",
    "img": "W216a.png"
   },
   {
    "code": "W.216b",
    "name": "Đường ngầm có nguy cơ lũ quét",
    "desc": "Biển báo hiệu sắp đến chỗ có đường ngầm (đường tràn), đoạn đường vượt qua sông, suối, khe cạn thường xuyên có lũ quét.",
    "img": "W216b.png"
   },
   {
    "code": "W.217",
    "name": "Bến phà",
    "desc": "Biển báo hiệu sắp đến bến phà. Người tham gia giao thông đường bộ phải tuân theo nội quy bến phà.",
    "img": "W217.png"
   },
   {
    "code": "W.218",
    "name": "Cửa chui",
    "desc": "Biển báo hiệu sắp đến chỗ đường có cổng chui, kiểu cổng tò vò chắn ngang như cổng đường hầm, cổng thành, cầu vượt đường bộ dạng cầu vòm...",
    "img": "W218.png"
   },
   {
    "code": "W.219",
    "name": "Dốc xuống nguy hiểm",
    "desc": "Biển báo hiệu sắp đến chỗ dốc xuống nguy hiểm. Trị số ghi trong biển chỉ độ dốc thực tế tính bằng %.",
    "img": "W219.png"
   },
   {
    "code": "W.220",
    "name": "Dốc lên nguy hiểm",
    "desc": "Biển báo hiệu sắp đến chỗ dốc lên nguy hiểm. Trị số ghi trong biển chỉ độ dốc thực tế tính bằng %.",
    "img": "W220.png"
   },
   {
    "code": "W.221a",
    "name": "Đường ổ gà, sống trâu",
    "desc": "Đường ổ gà, sống trâu",
    "img": "W221a.png"
   },
   {
    "code": "W.221b",
    "name": "Đường có sóng mấp mô nhân tạo",
    "desc": "Đường có sóng mấp mô nhân tạo",
    "img": "W221b.png"
   },
   {
    "code": "W.222a",
    "name": "Đường trơn",
    "desc": "Biển báo hiệu sắp đến đoạn đường có thể xảy ra trơn trượt đặc biệt là khi thời tiết xấu, mưa phùn. Lái xe cần tránh hãm phanh, tăng ga, sang số đột ngột hoặc cho xe chạy với tốc độ cao.",
    "img": "W222a.png"
   },
   {
    "code": "W.222b",
    "name": "Lề đường nguy hiểm",
    "desc": "Lề đường nguy hiểm",
    "img": "W222b.png"
   },
   {
    "code": "W.223a",
    "name": "Vách núi nguy hiểm",
    "desc": "Vách núi nguy hiểm",
    "img": "W223a.png"
   },
   {
    "code": "W.223b",
    "name": "Vách núi nguy hiểm",
    "desc": "Vách núi nguy hiểm",
    "img": "W223b.png"
   },
   {
    "code": "W.224",
    "name": "Đường người đi bộ cắt ngang",
    "desc": "Biển báo hiệu sắp đến phần đường ngang dành cho người đi bộ. Gặp biển này các lái xe phải nhường đường cho người đi bộ.",
    "img": "W224.png"
   },
   {
    "code": "W.225",
    "name": "Trẻ em",
    "desc": "Biển báo hiệu gần đến đoạn đường thường có trẻ em đi ngang qua hoặc tụ tập trên đường như ở vườn trẻ, trường học, câu lạc bộ đi ra. Chiều dài của đoạn đường này có thể được chỉ dẫn bằng biển phụ số 501 'Phạm vi tác dụng của biển' đặt bên dưới biển chính.",
    "img": "W225.png"
   },
   {
    "code": "W.226",
    "name": "Đường người đi xe đạp cắt ngang",
    "desc": "Biển báo hiệu gần đến chỗ thường có người đi xe đạp từ những đường nhỏ cắt ngang qua hoặc từ đường dành cho xe đạp đi nhập vào đường ô tô.",
    "img": "W226.png"
   },
   {
    "code": "W.227",
    "name": "Công trường",
    "desc": "Công trường",
    "img": "W227.png"
   },
   {
    "code": "W.228a",
    "name": "Đá lở",
    "desc": "Đá lở",
    "img": "W228a.png"
   },
   {
    "code": "W.228b",
    "name": "Đá lở",
    "desc": "Đá lở",
    "img": "W228b.png"
   },
   {
    "code": "W.228c",
    "name": "Sỏi đá bắn lên",
    "desc": "Sỏi đá bắn lên",
    "img": "W228c.png"
   },
   {
    "code": "W.228d",
    "name": "Nền đường yếu",
    "desc": "Nền đường yếu",
    "img": "W228d.png"
   },
   {
    "code": "W.229",
    "name": "Dải máy bay lên xuống",
    "desc": "Dải máy bay lên xuống",
    "img": "W229.png"
   },
   {
    "code": "W.230",
    "name": "Gia súc",
    "desc": "Gia súc",
    "img": "W230.png"
   },
   {
    "code": "W.231",
    "name": "Thú rừng vượt qua đường",
    "desc": "Thú rừng vượt qua đường",
    "img": "W231.png"
   },
   {
    "code": "W.232",
    "name": "Gió ngang",
    "desc": "Gió ngang",
    "img": "W232.png"
   },
   {
    "code": "W.233",
    "name": "Nguy hiểm khác",
    "desc": "Nguy hiểm khác",
    "img": "W233.png"
   },
   {
    "code": "W.234",
    "name": "Giao nhau với đường hai chiều",
    "desc": "Biển báo hiệu trên đường một chiều sắp đến chỗ giao nhau với đường hai chiều.",
    "img": "W234.png"
   },
   {
    "code": "W.235",
    "name": "Đường đôi",
    "desc": "Biển báo hiệu sắp đến đoạn đường đôi (chiều đi và chiều về phân biệt rõ ràng bằng giải phân cách cứng).",
    "img": "W235.png"
   },
   {
    "code": "W.236",
    "name": "Hết đường đôi",
    "desc": "Biển báo hiệu sắp kết thúc đoạn đường đôi (đoạn đường hết giải phân cách cứng).",
    "img": "W236.png"
   },
   {
    "code": "W.237",
    "name": "Đường có độ vòng lớn",
    "desc": "Biển báo hiệu sắp đến chiếc cầu có độ vồng rất lớn ảnh hưởng tới tầm nhìn.",
    "img": "W237.png"
   },
   {
    "code": "W.238",
    "name": "Đường cao tốc phía trước",
    "desc": "Biển báo hiệu sắp đến đường cao tốc.",
    "img": "W238.png"
   },
   {
    "code": "W.239",
    "name": "Đường cáp điện ở phía trên",
    "desc": "Đường cáp điện ở phía trên",
    "img": "W239.png"
   },
   {
    "code": "W.240",
    "name": "Đường hầm phía trước",
    "desc": "Biển báo hiệu sắp tới đường hầm (đường chạy hai chiều xe mà chiếu sáng lại không tốt).",
    "img": "W240.png"
   },
   {
    "code": "W.241",
    "name": "Ùn tắc giao thông",
    "desc": "Ùn tắc giao thông",
    "img": "W241.png"
   },
   {
    "code": "W.242a",
    "name": "Nơi đường sắt giao vuông góc với đường bộ",
    "desc": "Biển W.242a báo hiệu chỗ giao nhau chỉ có một đường sắt cắt ngang đường bộ.",
    "img": "W242a.png"
   },
   {
    "code": "W.242b",
    "name": "Nơi 2 đường sắt giao nhau với đường bộ",
    "desc": "Nơi 2 đường sắt giao nhau với đường bộ",
    "img": "W242b.png"
   },
   {
    "code": "W.243a",
    "name": "Nơi đường sắt giao không vuông góc với đường bộ",
    "desc": "Đặt cách ray đường sắt gần nhất 50m",
    "img": "W243a.png"
   },
   {
    "code": "W.243b",
    "name": "Nơi đường sắt giao không vuông góc với đường bộ",
    "desc": "Đặt cách ray đường sắt gần nhất 100m",
    "img": "W243b.png"
   },
   {
    "code": "W.243c",
    "name": "Nơi đường sắt giao không vuông góc với đường bộ",
    "desc": "Đặt cách ray đường sắt gần nhất 150m",
    "img": "W243c.png"
   },
   {
    "code": "W.244",
    "name": "Đoạn đường hay xảy ra tai nạn",
    "desc": "Biển báo hiệu đoạn đường phía trước thường xảy ra tai nạn để lái xe cần đặc biệt chú ý.",
    "img": "W244.png"
   },
   {
    "code": "W.245a",
    "name": "Đi chậm",
    "desc": "Đi chậm",
    "img": "W245a.png"
   },
   {
    "code": "W.245b",
    "name": "Đi chậm",
    "desc": "Đi chậm",
    "img": "W245b.png"
   },
   {
    "code": "W.246a",
    "name": "Chú ý chướng ngại vật: Vòng tránh sang hai bên",
    "desc": "Biển báo hiệu phía trước có chướng ngại vật. người lái xe cần giảm tốc độ đi vòng tránh sang hai bên.",
    "img": "W246a.png"
   },
   {
    "code": "W.246b",
    "name": "Chú ý chướng ngại vật: Vòng tránh sang bên trái",
    "desc": "Biển báo hiệu phía trước có chướng ngại vật. người lái xe cần giảm tốc độ đi vòng tránh sang bên trái.",
    "img": "W246b.png"
   },
   {
    "code": "W.246c",
    "name": "Chú ý chướng ngại vật: Vòng tránh sang bên phải",
    "desc": "Biển báo hiệu phía trước có chướng ngại vật. người lái xe cần giảm tốc độ đi vòng tránh sang bên phải.",
    "img": "W246c.png"
   }
  ]
 },
 {
  "title": "Biển hiệu lệnh",
  "signs": [
   {
    "code": "R.122",
    "name": "Dừng lại",
    "desc": "Biển báo hiệu buộc các xe cơ giới và thô sơ kể cả xe được ưu tiên theo quy định phải dừng lại. Chỉ được phép đi nếu có người điều khiển giao thông hoặc đèn cờ cho phép đi. Nếu không thì chỉ được phép đi khi trên đường không còn nguy cơ gây mất an toàn giao thông.",
    "img": "R122.png"
   },
   {
    "code": "R.301a",
    "name": "Các xe chỉ được đi thẳng",
    "desc": "Được đặt trước ngã ba, ngã tư. Các xe chỉ được đi thẳng ở khu vực ngã ba, ngã tư.",
    "img": "R301a.png"
   },
   {
    "code": "R.301b",
    "name": "Các xe chỉ được rẽ phải",
    "desc": "Được đặt sau ngã ba, ngã tư. Các xe chỉ được rẽ phải ở khu vực trước mặt biển.",
    "img": "R301b.png"
   },
   {
    "code": "R.301c",
    "name": "Các xe chỉ được rẽ trái",
    "desc": "Được đặt sau ngã ba, ngã tư. Các xe chỉ được rẽ trái ở khu vực trước mặt biển.",
    "img": "R301c.png"
   },
   {
    "code": "R.301d",
    "name": "Các xe chỉ được rẽ phải",
    "desc": "Được đặt trước ngã ba, ngã tư. Các xe chỉ được rẽ phải ở phạm vi ngã ba, ngã tư đằng sau mặt biển.",
    "img": "R301d.png"
   },
   {
    "code": "R.301e",
    "name": "Các xe chỉ được rẽ trái",
    "desc": "Được đặt trước ngã ba, ngã tư. Các xe chỉ được rẽ trái ở phạm vi ngã ba, ngã tư đằng sau mặt biển.",
    "img": "R301e.png"
   },
   {
    "code": "R.301f",
    "name": "Các xe chỉ được đi thẳng và rẽ phải",
    "desc": "Được đặt trước ngã ba, ngã tư. Các xe chỉ được phép đi thẳng hay rẽ phải ở khu vực sau mặt biển.",
    "img": "R301f.png"
   },
   {
    "code": "R.301g",
    "name": "Các xe chỉ được đi thẳng và rẽ trái",
    "desc": "Được đặt trước ngã ba, ngã tư. Các xe chỉ được phép đi thẳng hay rẽ trái ở khu vực sau mặt biển và được phép quay đầu xe để đi theo hướng ngược lại.",
    "img": "R301g.png"
   },
   {
    "code": "R.301h",
    "name": "Các xe chỉ được rẽ trái và phải",
    "desc": "Được đặt sau ngã ba, ngã tư. Các xe chỉ được phép rẽ trái, quay đầu hoặc rẽ phải ở khu vực ngã ba, ngã tư trước mặt biển.",
    "img": "R301h.png"
   },
   {
    "code": "R.302a",
    "name": "Hướng phải đi vòng chướng ngại vật",
    "desc": "Hướng phải đi vòng chướng ngại vật",
    "img": "R302a.png"
   },
   {
    "code": "R.302b",
    "name": "Hướng phải đi vòng chướng ngại vật",
    "desc": "Hướng phải đi vòng chướng ngại vật",
    "img": "R302b.png"
   },
   {
    "code": "R.302c",
    "name": "Hướng phải đi vòng chướng ngại vật",
    "desc": "Hướng phải đi vòng chướng ngại vật",
    "img": "R302c.png"
   },
   {
    "code": "R.303",
    "name": "Nơi giao nhau chạy theo vòng xuyến",
    "desc": "Biển có hiệu lực bắt buộc các xe muốn chuyển hướng phải chạy vòng theo đảo an toàn theo hướng mũi tên tại nơi đường giao nhau (ngã ba, ngã tư).",
    "img": "R303.png"
   },
   {
    "code": "R.304",
    "name": "Đường dành cho xe thô sơ",
    "desc": "Biển báo đường dành cho xe thô sơ (kể cả xe của người khuyết tật) và người đi bộ, bắt buộc phải đi theo đường dành riêng này, cấm phương tiện giao thông cơ giới kể cả các xe được ưu tiên theo Luật Giao thông đường bộ đi vào đường đã đặt biển này, trừ trường hợp đi cắt ngang qua nhưng phải bảo đảm tuyệt đối an toàn cho người đi bộ.",
    "img": "R304.png"
   },
   {
    "code": "R.305",
    "name": "Đường dành cho người đi bộ",
    "desc": "Biển báo đường dành riêng cho người đi bộ.Các phương tiện giao thông đường bộ kể cả xe được ưu tiên theo Luật Giao thông đường bộ không được phép đi vào, trừ trường hợp đi cắt ngang qua, nhưng phải bảo đảm tuyệt đối an toàn cho người đi bộ.",
    "img": "R305.png"
   },
   {
    "code": "R.306",
    "name": "Tốc độ tối thiểu cho phép",
    "desc": "Biển báo tốc độ tối thiểu cho phép. Biển có hiệu lực bắt buộc các loại xe cơ giới chạy với tốc độ không nhỏ hơn trị số ghi trên biển trong điều kiện giao thông thuận lợi và an toàn. Các loại xe có tốc độ tối đa theo quy định của nhà sản xuất không đạt tốc độ tối thiểu đã ghi trên biển không được phép đi vào đường này.",
    "img": "R306.png"
   },
   {
    "code": "R.307",
    "name": "Hết hạn chế tốc độ tối thiểu",
    "desc": "Biển báo hết đoạn đường hạn chế tốc độ tối thiểu. Kể từ biển này các xe được phép chạy chậm hơn trị số ghi trên biển nhưng không được gây cản trở các xe khác.",
    "img": "R307.png"
   },
   {
    "code": "R.308a",
    "name": "Tuyến đường cầu vượt cắt qua",
    "desc": "Biển số R.308a báo cho người lái xe chỉ được đi thẳng hoặc rẽ trái trên cầu vượt.",
    "img": "R308a.png"
   },
   {
    "code": "R.308b",
    "name": "Tuyến đường cầu vượt cắt qua",
    "desc": "Biển số R.308b báo cho người lái xe chỉ được đi thẳng hoặc rẽ phải trên cầu vượt.",
    "img": "R308b.png"
   },
   {
    "code": "R.309",
    "name": "Ấn còi",
    "desc": "Biển báo lệnh cho người lái xe phải bấm còi.",
    "img": "R309.png"
   },
   {
    "code": "R.310a",
    "name": "Hướng đi phải theo cho xe chở hàng nguy hiểm",
    "desc": "Hướng đi phải theo cho xe chở hàng nguy hiểm",
    "img": "R310a.png"
   },
   {
    "code": "R.310b",
    "name": "Hướng đi phải theo cho xe chở hàng nguy hiểm",
    "desc": "Hướng đi phải theo cho xe chở hàng nguy hiểm",
    "img": "R310b.png"
   },
   {
    "code": "R.310c",
    "name": "Hướng đi phải theo cho xe chở hàng nguy hiểm",
    "desc": "Hướng đi phải theo cho xe chở hàng nguy hiểm",
    "img": "R310c.png"
   },
   {
    "code": "R.403a",
    "name": "Đường dành cho ôtô",
    "desc": "Biển báo hiệu bắt đầu đường dành cho các loại ôtô đi lại.",
    "img": "R403a.png"
   },
   {
    "code": "R.403b",
    "name": "Đường dành cho ôtô, xe máy",
    "desc": "Biển báo hiệu bắt đầu đường dành cho các loại ôtô, xe máy (kể cả xe gắn máy).",
    "img": "R403b.png"
   },
   {
    "code": "R.404a",
    "name": "Hết đoạn đường dành cho ôtô",
    "desc": "Đến hết đoạn đường dành cho ôtô đi lại",
    "img": "R404a.png"
   },
   {
    "code": "R.404b",
    "name": "Hết đoạn đường dành cho ôtô và xe máy",
    "desc": "Đến hết đoạn đường dành cho ôtô, xe máy đi lại",
    "img": "R404b.png"
   },
   {
    "code": "R.411",
    "name": "Hướng đi trên mỗi làn đường phải theo",
    "desc": "Biển báo hiệu cho người tham gia giao thông biết số lượng làn đường trên mặt đường và hướng đi trên mỗi làn đường theo vạch kẻ đường.",
    "img": "R411.png"
   },
   {
    "code": "R.412a",
    "name": "Làn đường dành cho xe khách",
    "desc": "Biển báo hiệu làn đường dành riêng cho ôtô khách (kể cả ôtô buýt).",
    "img": "R412a.png"
   },
   {
    "code": "R.412b",
    "name": "Làn đường dành cho xe con",
    "desc": "Làn đường dành cho xe con",
    "img": "R412b.png"
   },
   {
    "code": "R.412c",
    "name": "Làn đường dành cho xe tải",
    "desc": "Làn đường dành cho xe tải",
    "img": "R412c.png"
   },
   {
    "code": "R.412d",
    "name": "Làn đường dành cho xe mô tô",
    "desc": "Làn đường dành cho xe mô tô",
    "img": "R412d.png"
   },
   {
    "code": "R.412f",
    "name": "Làn đường dành cho xe ô tô",
    "desc": "Làn đường dành cho xe ô tô",
    "img": "R412f.png"
   },
   {
    "code": "R.413i",
    "name": "Kết thúc làn đường dành cho xe khách",
    "desc": "Kết thúc làn đường dành cho xe khách",
    "img": "R413i.png"
   },
   {
    "code": "R.413j",
    "name": "Kết thúc làn đường dành cho xe con",
    "desc": "Kết thúc làn đường dành cho xe con",
    "img": "R413j.png"
   },
   {
    "code": "R.413k",
    "name": "Kết thúc làn đường dành cho xe tải",
    "desc": "Kết thúc làn đường dành cho xe tải",
    "img": "R413k.png"
   },
   {
    "code": "R.413l",
    "name": "Kết thúc làn đường dành cho xe mô tô",
    "desc": "Kết thúc làn đường dành cho xe mô tô",
    "img": "R413l.png"
   },
   {
    "code": "R.413n",
    "name": "Kết thúc làn đường dành cho xe ô tô",
    "desc": "Kết thúc làn đường dành cho xe ô tô",
    "img": "R413n.png"
   },
   {
    "code": "R.415",
    "name": "Biển gộp làn đường theo phương tiện",
    "desc": "Biển gộp làn đường theo phương tiện",
    "img": "R415.png"
   },
   {
    "code": "R.420",
    "name": "Bắt đầu khu dân cư",
    "desc": "Biển báo hiệu bắt đầu đoạn đường vào phạm vi khu đông dân cư. Biển có tác dụng báo cho người tham gia giao thông biết phạm vi phải tuân theo những quy định đi đường được áp dụng ở khu đông dân cư.",
    "img": "R420.png"
   },
   {
    "code": "R.421",
    "name": "Hết khu đông dân cư",
    "desc": "Biển báo hiệu hết đoạn đường qua phạm vi khu đông dân cư. Biển có tác dụng báo cho người tham gia giao thông biết phạm vi phải tuân theo những quy định đi đường được áp dụng ở khu đông dân cư đã hết hiệu lực.",
    "img": "R421.png"
   },
   {
    "code": "R.E,9a",
    "name": "Cấm đỗ xe trong khu vực",
    "desc": "Biển báo Cấm đỗ xe trong khu vực có hiệu lực cho tất cả các tuyến đường trong một khu vực (hiệu lực cho cả khu vực).",
    "img": "RE9a.png"
   },
   {
    "code": "R.E,9b",
    "name": "Cấm đỗ xe theo giờ trong khu vực",
    "desc": "Biển báo Cấm đỗ xe theo giờ trong khu vực có hiệu lực cho tất cả các tuyến đường trong một khu vực (hiệu lực cho cả khu vực).",
    "img": "RE9b.png"
   },
   {
    "code": "R.E,9c",
    "name": "Khu vực đỗ xe",
    "desc": "Biển báo khu vực đỗ xe trong khu vực có hiệu lực cho tất cả các tuyến đường trong một khu vực (hiệu lực cho cả khu vực).",
    "img": "RE9c.png"
   },
   {
    "code": "R.E,9d",
    "name": "Hạn chế tốc độ tối đa trong khu vực",
    "desc": "Để quy định hạn chế tốc độ tối đa trong khu vực có hiệu lực cho tất cả các tuyến đường trong một khu vực (hiệu lực cho cả khu vực).",
    "img": "RE9d.png"
   },
   {
    "code": "R.E,10a",
    "name": "Hết cấm đỗ xe trong khu vực",
    "desc": "Để báo hiệu hết cấm đỗ xe trong khu vực có hiệu lực cho tất cả các tuyến đường trong một khu vực (hiệu lực cho cả khu vực).",
    "img": "RE10a.png"
   },
   {
    "code": "R.E,10a",
    "name": "Hết cấm đỗ xe theo giờ trong khu vực",
    "desc": "Để báo hiệu hết cấm đỗ xe theo giờ trong khu vực có hiệu lực cho tất cả các tuyến đường trong một khu vực (hiệu lực cho cả khu vực).",
    "img": "RE10a.png"
   },
   {
    "code": "R.E,10c",
    "name": "Hết khu vực đỗ xe",
    "desc": "Để quy định hết khu vực đỗ xe trong khu vực có hiệu lực cho tất cả các tuyến đường trong một khu vực (hiệu lực cho cả khu vực).",
    "img": "RE10c.png"
   },
   {
    "code": "R.E,10d",
    "name": "Hết hạn chế tốc độ tối đa trong khu vực",
    "desc": "Để quy định hết hạn chế tốc độ tối đa trong khu vực có hiệu lực cho tất cả các tuyến đường trong một khu vực (hiệu lực cho cả khu vực).",
    "img": "RE10d.png"
   },
   {
    "code": "R.E,11a",
    "name": "Báo hiệu có hầm chui",
    "desc": "Chỉ dẫn đoạn đường qua hầm có áp dụng quy định giao thông riêng.",
    "img": "RE11a.png"
   },
   {
    "code": "R.E,11b",
    "name": "Kết thúc hầm chui",
    "desc": "Chỉ dẫn hết đoạn đường qua hầm, các quy định giao thông riêng không còn áp dụng.",
    "img": "RE11b.png"
   }
  ]
 },
 {
  "title": "Biển chỉ dẫn",
  "signs": [
   {
    "code": "I.401",
    "name": "Bắt đầu đường ưu tiên",
    "desc": "Biển chỉ dẫn các phương tiện trên trục đường chính được ưu tiên đi trước ở nơi đường giao nhau, các phương tiện từ đường nhánh ra phải dừng lại nhường đường cho phương tiện trên đường chính đi trước, trừ các xe được ưu tiên theo Luật Giao thông đường bộ.",
    "img": "I401.png"
   },
   {
    "code": "I.402",
    "name": "Hết đường ưu tiên",
    "desc": "Biển chỉ dẫn đã hết đoạn đường ưu tiên. Trên đoạn đường tiếp theo, các xe đi đúng với tốc độ quy định, qua nơi giao nhau ưu tiên bên phải.",
    "img": "I402.png"
   },
   {
    "code": "I.405a",
    "name": "Đường cụt",
    "desc": "Đường cụt",
    "img": "I405a.png"
   },
   {
    "code": "I.405b",
    "name": "Đường cụt",
    "desc": "Đường cụt",
    "img": "I405b.png"
   },
   {
    "code": "I.405c",
    "name": "Đường cụt",
    "desc": "Đường cụt",
    "img": "I405c.png"
   },
   {
    "code": "I.406",
    "name": "Được ưu tiên qua đường hẹp",
    "desc": "Biển chỉ dẫn có quyền được ưu tiên đi trước trên đoạn đường hẹp khi gặp xe đi ngược chiều, trừ trường hợp trên hướng đi ngược chiều có phương tiện đã đi vào phạm vi đường hẹp thì xe đi theo chiều ưu tiên cũng phải nhường đường.",
    "img": "I406.png"
   },
   {
    "code": "I.407a",
    "name": "Đường một chiều",
    "desc": "Chỉ cho phép các loại phương tiệngiao thông đi vào theo chiều mũi tên chỉ, cấm quay đầu ngược lại (trừ các xe được quyền ưu tiên theo Luật Giao thông đường bộ).",
    "img": "I407a.png"
   },
   {
    "code": "I.407b",
    "name": "Đường một chiều",
    "desc": "Đường một chiều",
    "img": "I407b.png"
   },
   {
    "code": "I.407b",
    "name": "Đường một chiều",
    "desc": "Đường một chiều",
    "img": "I407b.png"
   },
   {
    "code": "I.408",
    "name": "Nơi đỗ xe",
    "desc": "Biển chỉ dẫn những nơi được phép đỗ xe, những bãi đỗ xe, bến xe v.v...",
    "img": "I408.png"
   },
   {
    "code": "I.408a",
    "name": "Nơi đỗ xe một phần trên hè phố",
    "desc": "Biển chỉ dẫn những nơi được phép đỗ xe một phần trên hè phố rộng, phải đặt biển số. Xe phải đổ từ 1⁄2 thân xe trở lên trên hè phố.",
    "img": "I408a.png"
   },
   {
    "code": "I.409",
    "name": "Chỗ quay xe",
    "desc": "Biển chỉ dẫn vị trí được phép quay đầu xe kiểu chữ U. Biển không cấm rẽ trái",
    "img": "I409.png"
   },
   {
    "code": "I.410",
    "name": "Khu vực quay xe",
    "desc": "Biển chỉ dẫn khu vực được phép quay đầu xe kiểu chữ U. Biển không cấm rẽ trái.",
    "img": "I410.png"
   },
   {
    "code": "I.413a",
    "name": "Đường phía trước có làn đường dành cho ô tô khách",
    "desc": "Biển chỉ dẫn đường có làn đường dành riêng cho xe ô tô khách theo chiều ngược lại. Biển được đặt ở ngã ba, ngã tư đầu đường một chiều mà hướng ngược chiều có xe ô tô khách được phép chạy.",
    "img": "I413a.png"
   },
   {
    "code": "I.413b",
    "name": "Rẽ ra đường có làn dành cho xe khách",
    "desc": "Biển chỉ dẫn ở ngã ba, ngã tư rẽ phải hoặc rẽ trái là rẽ ra đường có làn đường dành cho xe ô tô khách.",
    "img": "I413b.png"
   },
   {
    "code": "I.413c",
    "name": "Rẽ ra đường có làn dành cho xe khách",
    "desc": "Biển chỉ dẫn ở ngã ba, ngã tư rẽ phải hoặc rẽ trái là rẽ ra đường có làn đường dành cho xe ô tô khách.",
    "img": "I413c.png"
   },
   {
    "code": "I.418",
    "name": "Lối đi ở những chỗ cấm rẽ",
    "desc": "Lối đi ở những chỗ cấm rẽ",
    "img": "I418.png"
   },
   {
    "code": "I.423a",
    "name": "Đường người đi bộ sang ngang",
    "desc": "Đường người đi bộ sang ngang",
    "img": "I423a.png"
   },
   {
    "code": "I.444",
    "name": "Xe kéo moóc",
    "desc": "Biển này đặt trên nóc buồng lái của xe kéo moóc",
    "img": "I444.png"
   },
   {
    "code": "I.446",
    "name": "Nơi đỗ xe dành cho người tàn tật",
    "desc": "Biển chỉ dẫn vị trí thiết bị chuyên dùng cho người tàn tật.",
    "img": "I446.png"
   },
   {
    "code": "I.447a",
    "name": "Cầu vượt liên thông",
    "desc": "Biển được đặt trước khi vào cầu vượt . Biển chỉ dẫn tại cầu vượt liên thông xe có thể đi thẳng hoặc theo chỉ dẫn trên hình vẽ để rẽ trái hay rẽ phải.",
    "img": "I447a.png"
   },
   {
    "code": "I.447b",
    "name": "Cầu vượt liên thông",
    "desc": "Biển được đặt trước khi vào cầu vượt . Biển chỉ dẫn tại cầu vượt liên thông xe có thể đi thẳng hoặc theo chỉ dẫn trên hình vẽ để rẽ trái hay rẽ phải.",
    "img": "I447b.png"
   },
   {
    "code": "I.448",
    "name": "Làn đường cứu nạn hay làn thoát xe khẩn cấp",
    "desc": "Biển chỉ dẫn gồm 3 cặp biển ở các cự ly 2 km, 1 km và 300 m nhằm chỉ dẫn cho ngƣời tham gia giao thông biết vị trí và khoảng cách có làn cứu nạn.",
    "img": "I448.png"
   },
   {
    "code": "I.449",
    "name": "Biển tên đường",
    "desc": "Biển báo tên đƣờng cho các tuyến đƣờng đối ngoại.",
    "img": "I449.png"
   }
  ]
 },
 {
  "title": "Biển phụ",
  "signs": [
   {
    "code": "S.501",
    "name": "Phạm vi tác dụng của biển",
    "desc": "Biển được đặt dưới các loại biển báo nguy hiểm, biển báo cấm hoặc hạn chế. Biển thông báo chiều dài đoạn đường nguy hiểm hay đoạn đường phải thi hành lệnh cấm hoặc hạn chế.",
    "img": "S501.png"
   },
   {
    "code": "S.502",
    "name": "Khoảng cách đến đối tượng báo hiệu",
    "desc": "Biển được đặt dưới các loại biển báo nguy hiểm, biển báo cấm hoặc hạn chế, biển hiệu lệnh và biển chỉ dẫn . Biển thông báo khoảng cách thực tế từ vị trí đặt biển đến đối tượng báo hiệu ở phía trước.",
    "img": "S502.png"
   },
   {
    "code": "S.503a",
    "name": "Hướng tác dụng của biển",
    "desc": "Hướng tác dụng của biển",
    "img": "S503a.png"
   },
   {
    "code": "S.503b",
    "name": "Hướng tác dụng của biển",
    "desc": "Hướng tác dụng của biển",
    "img": "S503b.png"
   },
   {
    "code": "S.503c",
    "name": "Hướng tác dụng của biển",
    "desc": "Hướng tác dụng của biển",
    "img": "S503c.png"
   },
   {
    "code": "S.503d",
    "name": "Hướng tác dụng của biển",
    "desc": "Hướng tác dụng của biển",
    "img": "S503d.png"
   },
   {
    "code": "S.503e",
    "name": "Hướng tác dụng của biển",
    "desc": "Hướng tác dụng của biển",
    "img": "S503e.png"
   },
   {
    "code": "S.503f",
    "name": "Hướng tác dụng của biển",
    "desc": "Hướng tác dụng của biển",
    "img": "S503f.png"
   },
   {
    "code": "S.504",
    "name": "Làn đường",
    "desc": "Làn đường",
    "img": "S504.png"
   },
   {
    "code": "S.506a",
    "name": "Hướng đường ưu tiên",
    "desc": "Hướng đường ưu tiên",
    "img": "S506a.png"
   }
  ]
 },
 {
  "title": "Biển vạch kẻ",
  "signs": [
   {
    "code": "Vạch 1.1",
    "name": "Vạch phân chia hai chiều xe chạy (vạch tim đường), dạng vạch đơn, đứt nét",
    "desc": "Dùng để phân chia hai chiều xe chạy ngược chiều nhau. Xe được phép cắt qua để sử dụng làn ngược chiều từ cả hai phía.",
    "img": "vach1.1.png"
   },
   {
    "code": "Vạch 1.3",
    "name": "Vạch phân chia hai chiều xe chạy (vạch tim đường), dạng vạch đôi, nét liền",
    "desc": "Dùng để phân chia hai chiều xe chạy ngược chiều, xe không được lấn làn, không được đè lên vạch.",
    "img": "vach1.3.png"
   },
   {
    "code": "Vạch 1.4",
    "name": "Vạch phân chia hai chiều xe chạy, dạng vạch đôi gồm một vạch nét liền, một vạch nét đứt",
    "desc": "Dùng để phân chia hai chiều xe chạy ngược chiều. Xe trên làn đường tiếp giáp với vạch đứt nét được phép cắt qua và sử dụng làn ngược chiều khi cần thiết; Xe trên làn đường tiếp giáp với vạch liền nét không được lấn làn hoặc đè lên vạch.",
    "img": "vach1.4.png"
   },
   {
    "code": "Vạch 2.1",
    "name": "Vạch phân chia các làn xe cùng chiều, dạng vạch đơn, đứt nét",
    "desc": "Dùng để phân chia các làn xe cùng chiều. Trong trường hợp này, xe được phép thực hiện việc chuyển làn đường qua vạch 2.1",
    "img": "vach2.1.png"
   },
   {
    "code": "Vạch 2.2",
    "name": "Vạch phân chia các làn xe cùng chiều, dạng vạch đơn, liền nét.",
    "desc": "Dùng để phân chia các làn xe cùng chiều trong trường hợp không cho phép xe chuyển làn hoặc sử dụng làn khác; xe không được lấn làn, không được đè lên vạch",
    "img": "vach2.2.png"
   },
   {
    "code": "Vạch 1.2",
    "name": "Vạch phân chia hai chiều xe chạy (vạch tim đường), dạng vạch đơn, nét liền",
    "desc": "Dùng để phân chia hai chiều xe chạy ngược chiều; xe không được lấn làn, không được đè lên vạch.",
    "img": "vach1.2.png"
   }
  ]
 }
];
