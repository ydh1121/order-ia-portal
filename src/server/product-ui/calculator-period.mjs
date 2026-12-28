const recurring=[['WEEK','1주 단위'],['FORTNIGHT','2주 단위'],['MONTH','월 단위']];
export const calculatorPeriods={
  choices:{FLEX:[['DAILY','매일'],['TWO_THREE_DAYS','2 ~ 3일'],...recurring],FIXED:recurring},
  defaults:{FLEX:'DAILY',FIXED:'WEEK',ONCE:''}
};
